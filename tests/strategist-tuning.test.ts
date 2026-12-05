import { test } from "node:test";
import assert from "node:assert/strict";
import { demoModeInstruction, parseChatMode, speedTuning } from "@/lib/strategist/tuning";

test("each speed changes how the model answers", () => {
  const fast = speedTuning("fast");
  const balanced = speedTuning("balanced");
  const deep = speedTuning("reasoning");

  assert.equal(fast.thinking, "minimal");
  assert.equal(deep.thinking, "high");
  assert.ok(fast.maxOutputTokens < balanced.maxOutputTokens && balanced.maxOutputTokens < deep.maxOutputTokens);
  assert.ok(fast.demoMaxOutputTokens < balanced.demoMaxOutputTokens && balanced.demoMaxOutputTokens < deep.demoMaxOutputTokens);
  assert.ok(fast.words < balanced.words && balanced.words < deep.words);
  assert.equal(fast.webSearch, false);
  assert.ok(deep.patienceMs > balanced.patienceMs, "Deep waits longer before a backup model takes over");
});

test("old and unknown speed names resolve safely", () => {
  assert.equal(speedTuning("advanced"), speedTuning("reasoning"));
  // No stated speed means the product default, Fast.
  assert.equal(speedTuning(undefined), speedTuning("fast"));
  assert.equal(speedTuning("turbo"), speedTuning("balanced"));
});

test("modes are parsed strictly and each has its own guidance", () => {
  assert.equal(parseChatMode("study"), "study");
  assert.equal(parseChatMode("<script>"), "general");
  assert.equal(parseChatMode(undefined), "general");
  const texts = new Set(["general", "research", "study", "coding"].map((m) => demoModeInstruction(parseChatMode(m))));
  assert.equal(texts.size, 4);
  assert.match(demoModeInstruction("study"), /Check yourself/);
  assert.match(demoModeInstruction("coding"), /code block/);
  assert.match(demoModeInstruction("research"), /EVIDENCE/);
});
