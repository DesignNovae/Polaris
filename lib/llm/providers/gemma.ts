/** The generative-model adapter: Gemma 4 first, the free Gemini Flash-Lite backup when Gemma is unavailable. */

import { ThinkingLevel } from "@google/genai";
import {
  DEFAULT_GEMMA_MODEL,
  PRIMARY_FIRST_TOKEN_MS,
  gemmaClient,
  getBackupModelId,
  getGemmaModelId,
  hasGemmaKey,
  patienceSignal,
} from "../gemma";
import { recordAnsweringModel } from "../model-trace";
import type {
  LLMProvider,
  LLMStreamChunk,
  ModelDescriptor,
  StreamRequest,
} from "./types";

const MODELS: ModelDescriptor[] = [
  {
    id: DEFAULT_GEMMA_MODEL,
    label: "Polaris AI",
    tier: "free",
    contextWindow: 262_144,
    capabilities: { longContext: true, reasoning: true, code: true },
    preferredFor: ["general", "research", "study", "coding"],
    modes: ["fast", "balanced", "advanced", "reasoning"],
  },
];

export const gemmaProvider: LLMProvider = {
  id: "gemma",
  name: "Polaris",
  defaultTier: "free",
  isConfigured: hasGemmaKey,
  listModels: () =>
    MODELS.map((model) => ({
      ...model,
      id: getGemmaModelId(),
      label:
        getGemmaModelId() === "gemma-4-31b-it"
          ? "Polaris AI Advanced"
          : "Polaris AI",
    })),
  async *streamChat(req: StreamRequest): AsyncGenerator<LLMStreamChunk> {
    const client = gemmaClient();
    if (!client) throw new Error("Polaris AI is not configured");

    const contents = req.messages.map((message) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: message.content }],
    }));
    if (contents.length === 0) throw new Error("Empty messages array");

    const open = (model: string, abortSignal?: AbortSignal) => client.models.generateContentStream({
      model,
      contents,
      config: {
        systemInstruction: req.system,
        temperature: req.temperature ?? 0.55,
        maxOutputTokens: req.maxOutputTokens ?? 1800,
        thinkingConfig: {
          thinkingLevel:
            req.thinkingLevel === "minimal"
              ? ThinkingLevel.MINIMAL : ThinkingLevel.HIGH,
          includeThoughts: false,
        },
        ...(abortSignal ? { abortSignal } : {}),
      },
    });

    // Gemma first, with a deadline for its first words. If it fails or stays
    // silent, switch to the free backup - possible only before any text has
    // reached the student, so a reply is never stitched from two models.
    const backup = getBackupModelId();
    const models = backup ? [getGemmaModelId(), backup] : [getGemmaModelId()];
    for (let index = 0; index < models.length; index++) {
      const isLast = index === models.length - 1;
      const timer = isLast ? null : patienceSignal(req.abortSignal, PRIMARY_FIRST_TOKEN_MS);
      let started = false;
      let tokensIn = 0;
      let tokensOut = 0;
      try {
        const stream = await open(models[index], timer?.signal ?? req.abortSignal);
        for await (const piece of stream) {
          if (req.abortSignal?.aborted) return;
          const text = piece.text;
          if (text) {
            if (!started) { started = true; timer?.settle(); recordAnsweringModel(models[index]); }
            yield { kind: "text", delta: text };
          }
          tokensIn = piece.usageMetadata?.promptTokenCount ?? tokensIn;
          tokensOut = piece.usageMetadata?.candidatesTokenCount ?? tokensOut;
        }
        if (started || isLast) {
          yield { kind: "done", tokensIn, tokensOut };
          return;
        }
      } catch (error) {
        if (started || isLast || req.abortSignal?.aborted) throw error;
        console.warn(`[polaris-ai] ${models[index]} unavailable, switching to ${models[index + 1]}:`, error instanceof Error ? error.message.slice(0, 160) : String(error));
      } finally {
        timer?.settle();
      }
    }
  },
};
