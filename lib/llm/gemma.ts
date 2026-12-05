import { createPartFromBase64, GoogleGenAI, ThinkingLevel } from "@google/genai";
import { answeredModelId, recordAnsweringModel } from "./model-trace";
import { groqComplete, groqConfig } from "./groq";

/**
 * Model boundary.
 *
 * Gemma 4 is the primary model for every generative feature, hosted on Google
 * AI Studio. When Gemma is overloaded, the free Gemini Flash-Lite backup
 * (getBackupModelId) answers on the same key. Callers cannot pick any other
 * model.
 */
export const GEMMA_MODEL_IDS = [
  "gemma-4-26b-a4b-it",
  "gemma-4-31b-it",
] as const;

export type GemmaModelId = (typeof GEMMA_MODEL_IDS)[number];
export const DEFAULT_GEMMA_MODEL: GemmaModelId = "gemma-4-26b-a4b-it";
export const GEMMA_PROVIDER_ID = "gemma";

/**
 * Free backup for when hosted Gemma is overloaded.
 *
 * Gemma 4 on the free AI Studio tier often answers an instant 503 or stalls
 * for 20+ seconds. Gemini Flash-Lite runs on the same AI Studio key at no
 * cost and stayed available when Gemma did not, so it answers whenever Gemma
 * fails or is too slow. Override with AI_BACKUP_MODEL, or set it to "off" to
 * keep every answer on Gemma.
 */
export function getBackupModelId(): string | null {
  const configured = process.env.AI_BACKUP_MODEL?.trim();
  if (configured === "off") return null;
  return configured || "gemini-flash-lite-latest";
}

/** How long Gemma gets to finish a whole (non-streamed) answer before the backup takes over. */
export const PRIMARY_PATIENCE_MS = 15_000;

/** How long a streamed Gemma answer may stay silent before the backup takes over. Gemma's first words normally arrive within 1-3s. */
export const PRIMARY_FIRST_TOKEN_MS = 6_000;

/**
 * An abort signal that fires when the caller's does, or after `ms` - and a way
 * to cancel the timer once the answer has started arriving.
 */
export function patienceSignal(parent: AbortSignal | undefined, ms: number): { signal: AbortSignal; settle: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error("primary model too slow")), ms);
  const onParent = () => controller.abort(parent?.reason);
  if (parent?.aborted) controller.abort(parent.reason);
  else parent?.addEventListener("abort", onParent, { once: true });
  return {
    signal: controller.signal,
    settle: () => { clearTimeout(timer); parent?.removeEventListener("abort", onParent); },
  };
}

/** The model(s) that answered in the current request (for traces). */
export function answeredModel(): string {
  return answeredModelId(getGemmaModelId());
}

export function getGemmaModelId(): GemmaModelId {
  const requested = process.env.GEMMA_MODEL;
  return GEMMA_MODEL_IDS.includes(requested as GemmaModelId)
    ? (requested as GemmaModelId)
    : DEFAULT_GEMMA_MODEL;
}

function getKey(override?: string | null): string | null {
  if (override?.trim()) return override.trim();
  // GEMINI_API_KEY remains a compatibility alias because Google AI Studio
  // issues the credential. It serves Gemma 4 exclusively in Polaris.
  return (
    process.env.GEMMA_API_KEY ||
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    null
  );
}

export function gemmaClient(override?: string | null): GoogleGenAI | null {
  const apiKey = getKey(override);
  return apiKey ? new GoogleGenAI({ apiKey }) : null;
}

export function hasGemmaKey(override?: string | null): boolean {
  return !!getKey(override);
}

export type GemmaTextRequest = {
  system: string;
  contents: string;
  temperature?: number;
  maxOutputTokens?: number;
  responseJsonSchema?: unknown;
  thinkingLevel?: "minimal" | "high";
  abortSignal?: AbortSignal;
  apiKey?: string | null;
  /** How long Gemma may take before a backup answers. Deep answers need longer. */
  patienceMs?: number;
  /** Told which model produced the answer, so traces can report it truthfully. */
  onModel?: (model: string) => void;
};

/** Overload and rate errors that usually clear within a second or two. */
function isTransientGemmaError(error: unknown): boolean {
  const status = (error as { status?: number } | null)?.status;
  if (status === 429 || status === 500 || status === 503) return true;
  const message = error instanceof Error ? error.message : String(error);
  return /UNAVAILABLE|high demand|RESOURCE_EXHAUSTED|overloaded/i.test(message);
}

function pause(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => { clearTimeout(timer); reject(signal.reason); }, { once: true });
  });
}

/**
 * One audited non-streaming entry point used by every text feature.
 *
 * Gemma answers first. If it fails with an overload error, or has not finished
 * within PRIMARY_PATIENCE_MS, the free backup model answers instead, with one
 * short retry if the backup is briefly overloaded too. Everything stops as
 * soon as the caller's abort signal fires, so each feature's own time limit
 * still holds. `onModel` is told which model produced the text.
 */
export async function generateGemmaText(
  request: GemmaTextRequest,
): Promise<string | null> {
  const primary = getGemmaModelId();
  const backup = getBackupModelId();
  const groq = groqConfig();
  type Step = { provider: "google" | "groq"; model: string; patience?: number };
  const plan: Step[] = [{ provider: "google", model: primary, patience: backup || groq ? (request.patienceMs ?? PRIMARY_PATIENCE_MS) : undefined }];
  if (backup) plan.push({ provider: "google", model: backup, patience: groq ? PRIMARY_PATIENCE_MS : undefined });
  if (groq) plan.push({ provider: "groq", model: groq.model });
  else plan.push({ provider: "google", model: backup ?? primary });
  for (let attempt = 0; ; attempt++) {
    const step = plan[attempt];
    const timer = step.patience ? patienceSignal(request.abortSignal, step.patience) : null;
    try {
      const signal = timer?.signal ?? request.abortSignal;
      const text = step.provider === "groq"
        ? (await groqComplete({
            system: request.responseJsonSchema
              ? `${request.system}\n\nReturn only a JSON object that matches this JSON schema:\n${JSON.stringify(request.responseJsonSchema)}`
              : request.system,
            messages: [{ role: "user", content: request.contents }],
            temperature: request.temperature,
            maxOutputTokens: request.maxOutputTokens,
            json: !!request.responseJsonSchema,
            abortSignal: signal,
          }))?.text ?? null
        : await generateGemmaTextOnce({ ...request, abortSignal: signal }, step.model);
      if (text) {
        recordAnsweringModel(step.model);
        request.onModel?.(step.model);
      }
      return text;
    } catch (error) {
      const callerGaveUp = request.abortSignal?.aborted === true;
      if (callerGaveUp) throw error;
      const primaryTooSlow = !!timer && timer.signal.aborted;
      if (primaryTooSlow || isTransientGemmaError(error)) {
        // Overloaded or slow: the next step, same provider or not.
        if (attempt >= plan.length - 1) throw error;
        // The backup is tried at once; a second backup attempt waits a moment.
        if (attempt > 0) await pause(700, request.abortSignal);
      } else {
        // Any other failure (an invalid or revoked key, a bad request) will
        // repeat on the same provider, so skip straight to a different one.
        const other = plan.findIndex((s, i) => i > attempt && s.provider !== step.provider);
        if (other === -1) throw error;
        attempt = other - 1;
      }
    } finally {
      timer?.settle();
    }
  }
}

async function generateGemmaTextOnce(
  request: GemmaTextRequest,
  model: string,
): Promise<string | null> {
  const client = gemmaClient(request.apiKey);
  if (!client) return null;

  const response = await client.models.generateContent({
    model,
    contents: request.contents,
    config: {
      systemInstruction: request.system,
      temperature: request.temperature ?? 0.4,
      maxOutputTokens: request.maxOutputTokens ?? 4096,
      thinkingConfig: {
        thinkingLevel:
          request.thinkingLevel === "minimal"
            ? ThinkingLevel.MINIMAL : ThinkingLevel.HIGH,
        includeThoughts: false,
      },
      ...(request.responseJsonSchema
        ? {
            responseMimeType: "application/json",
            responseJsonSchema: request.responseJsonSchema,
          }
        : {}),
      ...(request.abortSignal ? { abortSignal: request.abortSignal } : {}),
    },
  });

  return response.text?.trim() || null;
}

export type GemmaVisionRequest = {
  system: string;
  prompt: string;
  imageBase64: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  maxOutputTokens?: number;
  responseJsonSchema?: unknown;
  abortSignal?: AbortSignal;
  apiKey?: string | null;
};

/**
 * Audited multimodal entry point (handwriting extraction).
 *
 * Gemma reads first. Hosted Gemma 4 often answers 503 "high demand" or
 * stalls, and an image upload must not fail on that, so the free backup
 * model (same key, also multimodal) reads it instead, with one short retry.
 */
export async function generateGemmaVisionText(
  request: GemmaVisionRequest,
): Promise<string | null> {
  const backup = getBackupModelId();
  const plan: Array<{ model: string; patience?: number }> = [
    { model: getGemmaModelId(), patience: backup ? 20_000 : undefined },
    ...(backup ? [{ model: backup }, { model: backup }] : []),
  ];
  for (let attempt = 0; ; attempt++) {
    const step = plan[attempt];
    const timer = step.patience ? patienceSignal(request.abortSignal, step.patience) : null;
    try {
      const text = await generateVisionOnce({ ...request, abortSignal: timer?.signal ?? request.abortSignal }, step.model);
      if (text) recordAnsweringModel(step.model);
      return text;
    } catch (error) {
      if (request.abortSignal?.aborted) throw error;
      const tooSlow = !!timer && timer.signal.aborted;
      if (attempt >= plan.length - 1) throw error;
      // A non-transient Gemma error (unsupported input, bad request) is
      // still worth one try on the other model; a backup failure that is not
      // transient will only repeat, so stop there.
      if (attempt > 0 && !tooSlow && !isTransientGemmaError(error)) throw error;
      if (attempt > 0) await pause(700, request.abortSignal);
    } finally {
      timer?.settle();
    }
  }
}

async function generateVisionOnce(request: GemmaVisionRequest, model: string): Promise<string | null> {
  const client = gemmaClient(request.apiKey);
  if (!client) return null;

  const response = await client.models.generateContent({
    model,
    contents: [
      createPartFromBase64(request.imageBase64, request.mimeType),
      { text: request.prompt },
    ],
    config: {
      systemInstruction: request.system,
      temperature: 0.1,
      maxOutputTokens: request.maxOutputTokens ?? 4096,
      thinkingConfig: {
        thinkingLevel: ThinkingLevel.MINIMAL,
        includeThoughts: false,
      },
      ...(request.responseJsonSchema
        ? {
            responseMimeType: "application/json",
            responseJsonSchema: request.responseJsonSchema,
          }
        : {}),
      ...(request.abortSignal ? { abortSignal: request.abortSignal } : {}),
    },
  });

  return response.text?.trim() || null;
}
export type RoadmapMilestone = {
  quarter: string;
  category: "Academics" | "Testing" | "Extracurriculars" | "Skills" | "Applications";
  title: string;
  description: string;
  priority: "high" | "medium" | "low";
  rationale: string;
  metric: string;
};

export type RoadmapResponse = {
  summary: string;
  gaps: string[];
  milestones: RoadmapMilestone[];
};

const STEP_KEYS = ["m1"] as const;
const STEP_FIELDS = ["quarter", "category", "title", "description", "priority", "rationale", "metric"] as const;

/** Flat fields prevent runaway nested-array output on the hosted endpoint. */
const STEP_SCHEMA = {
  type: "object",
  properties: Object.fromEntries(
    STEP_KEYS.flatMap((key) => STEP_FIELDS.map((field) => [key + "_" + field, { type: "string" }])),
  ),
  required: STEP_KEYS.flatMap((key) => STEP_FIELDS.map((field) => key + "_" + field)),
} as const;

function parseFirstJsonObject<T>(text: string): T {
  const start = text.indexOf("{");
  if (start < 0) throw new Error("JSON object missing");
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i += 1) {
    const char = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === "{") depth += 1;
    else if (char === "}" && --depth === 0) {
      return JSON.parse(text.slice(start, i + 1)) as T;
    }
  }
  throw new Error("Incomplete JSON object");
}

function parseStepBatch(text: string): RoadmapMilestone[] {
  const parsed = parseFirstJsonObject<Record<string, string>>(text);
  return STEP_KEYS.map((key) => {
    const category = parsed[key + "_category"];
    const priority = parsed[key + "_priority"];
    if (!["Academics", "Testing", "Extracurriculars", "Skills", "Applications"].includes(category)) {
      throw new Error("Invalid roadmap category");
    }
    if (!["high", "medium", "low"].includes(priority)) {
      throw new Error("Invalid roadmap priority");
    }
    return {
      quarter: parsed[key + "_quarter"],
      category: category as RoadmapMilestone["category"],
      title: parsed[key + "_title"],
      description: parsed[key + "_description"],
      priority: priority as RoadmapMilestone["priority"],
      rationale: parsed[key + "_rationale"],
      metric: parsed[key + "_metric"],
    };
  });
}

export async function generateRoadmap(
  systemPrompt: string,
  userPrompt: string,
): Promise<RoadmapResponse | null> {
  const stepRules = [
    "Create exactly one milestone for the requested focus.",
    "Keep every field concise and use original wording.",
    "Category must be exactly one of: Academics, Testing, Extracurriculars, Skills, Applications.",
    "Priority must be exactly high, medium, or low.",
    "Description and rationale must each be one short sentence. Metric must be measurable.",
  ].join("\n");
  const stepPrompts = [
    "Months 1-3: the single highest-leverage academic foundation.",
    "Months 1-3: the single highest-leverage testing foundation.",
    "Months 3-6: one realistic research, leadership, or community milestone.",
    "Months 3-6: one shipped-project or durable skill milestone.",
    "Months 6-9: one measurable competitive distinction milestone.",
    "Months 6-12: one testing outcome or balanced university-list milestone.",
    "Months 9-15: one essays, recommendations, or portfolio milestone.",
    "Months 12-18: one scholarship and application-submission milestone.",
  ];

  // One deadline for the whole staged generation. A stalled provider otherwise
  // held this request open indefinitely; past the deadline every pending call
  // aborts and the caller fills the plan deterministically.
  const deadline = AbortSignal.timeout(45_000);

  try {
    // Use the complete retrieved context once for diagnosis. Repeating it in
    // every stage would exceed Gemma's free-tier input-token budget.
    const diagnosisText = await generateGemmaText({
      system: systemPrompt,
      contents: [
        userPrompt.slice(0, 3500),
        "In under 55 words, write one original strategic diagnosis. Return only the diagnosis paragraph.",
      ].join("\n\n"),
      temperature: 0.3,
      maxOutputTokens: 260,
      thinkingLevel: "minimal",
      abortSignal: deadline,
    });
    if (!diagnosisText) return null;
    const diagnosis = diagnosisText.replace(/^\s*#+\s*/, "").trim();

    // A compact evidence prefix + Gemma's diagnosis keeps all eight parallel
    // planning stages well below the hosted free-tier token-per-minute cap.
    const compactContext = [
      userPrompt.slice(0, 2400),
      "GEMMA 4 DIAGNOSIS:",
      diagnosis,
    ].join("\n");
    const settled = await Promise.allSettled(
      stepPrompts.map((focus) => generateGemmaText({
        system: systemPrompt,
        contents: [compactContext, stepRules, focus].join("\n\n"),
        responseJsonSchema: STEP_SCHEMA,
        temperature: 0.4,
        maxOutputTokens: 550,
        thinkingLevel: "minimal",
        abortSignal: deadline,
      })),
    );
    const milestones: RoadmapMilestone[] = [];
    const retryIndexes: number[] = [];
    settled.forEach((result, index) => {
      try {
        if (result.status !== "fulfilled" || !result.value) throw new Error("stage missing");
        milestones.push(...parseStepBatch(result.value));
      } catch {
        retryIndexes.push(index);
      }
    });

    // Retry only malformed/limited stages with a tiny context. The public
    // trace still reports any deterministic fills if a retry also fails.
    if (retryIndexes.length) {
      const retried = await Promise.allSettled(
        retryIndexes.map((index) => generateGemmaText({
          system: systemPrompt,
          contents: [diagnosis, stepRules, stepPrompts[index]].join("\n\n"),
          responseJsonSchema: STEP_SCHEMA,
          temperature: 0.25,
          maxOutputTokens: 700,
          thinkingLevel: "minimal",
          abortSignal: deadline,
        })),
      );
      for (const result of retried) {
        try {
          if (result.status === "fulfilled" && result.value) {
            milestones.push(...parseStepBatch(result.value));
          }
        } catch {
          // The caller transparently fills this one deterministic slot.
        }
      }
    }
    if (!diagnosis || milestones.length === 0 || milestones.some((item) => Object.values(item).some((value) => !value))) return null;
    return { summary: diagnosis.slice(0, 700), gaps: [], milestones };
  } catch (error) {
    console.error("[gemma] staged roadmap generation failed", error);
    return null;
  }
}
