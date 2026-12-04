/**
 * Groq: a free, fast second backup behind Gemma and Gemini Flash-Lite.
 *
 * Off until GROQ_API_KEY is set (a free key from console.groq.com). The model
 * defaults to Qwen 3.8 27B (fast, follows length and JSON instructions well) and can be changed with GROQ_MODEL. Groq speaks
 * the OpenAI chat-completions protocol, so this is a plain fetch client with
 * no extra dependency.
 */

const ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";

export function groqConfig(): { key: string; model: string } | null {
  const key = process.env.GROQ_API_KEY?.trim();
  if (!key) return null;
  return { key, model: process.env.GROQ_MODEL?.trim() || "qwen/qwen3.8-27b" };
}

type GroqMessage = { role: "system" | "user" | "assistant"; content: string };

export type GroqRequest = {
  system: string;
  messages: GroqMessage[];
  temperature?: number;
  maxOutputTokens?: number;
  /** Ask for a JSON object; the schema itself is described in the prompt. */
  json?: boolean;
  abortSignal?: AbortSignal;
};

/** An error Groq returned with an HTTP status, so callers can classify it. */
export class GroqError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "GroqError";
  }
}

function body(cfg: { model: string }, req: GroqRequest, stream: boolean) {
  return JSON.stringify({
    model: cfg.model,
    messages: [{ role: "system", content: req.system }, ...req.messages],
    temperature: req.temperature ?? 0.4,
    max_tokens: req.maxOutputTokens ?? 2048,
    stream,
    ...(req.json ? { response_format: { type: "json_object" } } : {}),
  });
}

async function post(cfg: { key: string; model: string }, req: GroqRequest, stream: boolean): Promise<Response> {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.key}`, "Content-Type": "application/json" },
    body: body(cfg, req, stream),
    signal: req.abortSignal,
    cache: "no-store",
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new GroqError(res.status, `groq ${res.status}: ${detail.slice(0, 200)}`);
  }
  return res;
}

/** One complete answer, or null when Groq is not configured. */
export async function groqComplete(req: GroqRequest): Promise<{ text: string; model: string } | null> {
  const cfg = groqConfig();
  if (!cfg) return null;
  const res = await post(cfg, req, false);
  const data = await res.json() as { choices?: Array<{ message?: { content?: string } }> };
  const text = data.choices?.[0]?.message?.content?.trim() ?? "";
  return text ? { text, model: cfg.model } : null;
}

/** A streamed answer as text deltas. Yields nothing when Groq is not configured. */
export async function* groqStream(req: GroqRequest): AsyncGenerator<string> {
  const cfg = groqConfig();
  if (!cfg) return;
  const res = await post(cfg, req, true);
  if (!res.body) return;
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let newline: number;
    while ((newline = buffer.indexOf("\n")) !== -1) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (payload === "[DONE]") return;
      try {
        const chunk = JSON.parse(payload) as { choices?: Array<{ delta?: { content?: string } }> };
        const delta = chunk.choices?.[0]?.delta?.content;
        if (delta) yield delta;
      } catch { /* a partial keep-alive line */ }
    }
  }
}
