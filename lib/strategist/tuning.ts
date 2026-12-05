/**
 * What the Strategist's Speed setting actually changes.
 *
 * The three speeds differ in how much the model thinks, how long an answer
 * may be, and how long Polaris waits before handing over to a backup model.
 * "advanced" is an older name for Deep that saved preferences may still hold.
 */

import type { RouteMode } from "@/lib/llm/providers/types";

export type SpeedTuning = {
  /** Gemma thinking level. */
  thinking: "minimal" | "high";
  /** Output cap for the full Strategist (signed in). */
  maxOutputTokens: number;
  /** Output cap for the public demo, which answers in fewer words. */
  demoMaxOutputTokens: number;
  /** Word budget stated to the model. */
  words: number;
  /** Fast skips the live web search, which is the slowest step. */
  webSearch: boolean;
  /** How long the primary model may take before a backup answers. */
  patienceMs: number;
  /** Overall time limit for one public demo answer. */
  timeoutMs: number;
  /** One line of style guidance added to the system prompt. */
  instruction: string;
};

const TUNING: Record<"fast" | "balanced" | "reasoning", SpeedTuning> = {
  fast: {
    thinking: "minimal",
    maxOutputTokens: 700,
    demoMaxOutputTokens: 360,
    words: 120,
    webSearch: false,
    patienceMs: 10_000,
    timeoutMs: 20_000,
    instruction: "SPEED: FAST. Give the direct answer and at most three concrete next steps. No preamble, no tables.",
  },
  balanced: {
    thinking: "minimal",
    maxOutputTokens: 1800,
    demoMaxOutputTokens: 600,
    words: 230,
    webSearch: true,
    patienceMs: 15_000,
    timeoutMs: 30_000,
    instruction: "SPEED: BALANCED. Answer first, then explain the reasoning briefly.",
  },
  reasoning: {
    thinking: "high",
    // High thinking spends tokens from the same allowance as the answer, so
    // the caps leave room for it; the word budget keeps the answer itself short.
    maxOutputTokens: 6000,
    demoMaxOutputTokens: 4000,
    words: 380,
    webSearch: true,
    patienceMs: 35_000,
    timeoutMs: 55_000,
    instruction: "SPEED: DEEP. Think the problem through before answering. Weigh the trade-offs, name the risks and what would change your advice, and finish with a prioritised plan.",
  },
};

export function speedTuning(mode: RouteMode | string | undefined): SpeedTuning {
  if (mode === "fast" || mode === undefined) return TUNING.fast;
  if (mode === "reasoning" || mode === "advanced") return TUNING.reasoning;
  return TUNING.balanced;
}

export type ChatMode = "general" | "research" | "study" | "coding";

export function parseChatMode(value: unknown): ChatMode {
  return value === "research" || value === "study" || value === "coding" ? value : "general";
}

/**
 * Mode guidance for the public demo. It has no live web search, so Research
 * works from the supplied evidence instead of promising to browse.
 */
export function demoModeInstruction(mode: ChatMode): string {
  switch (mode) {
    case "research":
      return "MODE: RESEARCH. Build the answer from the EVIDENCE section: compare what the sources say, cite them as [1], [2], say where they disagree, and name the official page the student must check for anything time-sensitive. Close with a 'Sources' line.";
    case "study":
      return "MODE: STUDY. Teach rather than tell: open with a one-sentence intuition, go step by step, define any term the first time you use it, and end with one 'Check yourself' question.";
    case "coding":
      return "MODE: CODING. Shape: (1) one sentence naming the exact problem you solve - if asked to pick one, pick one that fits the student's goals; (2) one runnable fenced code block with a language tag and built-in sample input, commenting only non-obvious lines; (3) '**Output**' then a ```text block with exactly what it prints; (4) '**How it works**' as 2-4 numbered one-line steps; (5) '**Watch out**' with one edge case. Never put citations or links inside code. If the question is not about code, answer it normally and keep it practical.";
    default:
      return "MODE: GENERAL. Balanced co-pilot tone, short paragraphs.";
  }
}
