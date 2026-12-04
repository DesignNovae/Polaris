import { test } from "node:test";
import assert from "node:assert/strict";
import { getBackupModelId, patienceSignal } from "@/lib/llm/gemma";
import { answeredModelId, recordAnsweringModel, runWithModelTrace } from "@/lib/llm/model-trace";

test("the free backup is on by default and can be switched off or changed", () => {
  const saved = process.env.AI_BACKUP_MODEL;
  try {
    delete process.env.AI_BACKUP_MODEL;
    assert.equal(getBackupModelId(), "gemini-flash-lite-latest");
    process.env.AI_BACKUP_MODEL = "off";
    assert.equal(getBackupModelId(), null);
    process.env.AI_BACKUP_MODEL = "gemini-3.5-flash";
    assert.equal(getBackupModelId(), "gemini-3.5-flash");
  } finally {
    if (saved === undefined) delete process.env.AI_BACKUP_MODEL; else process.env.AI_BACKUP_MODEL = saved;
  }
});

test("the patience signal fires after its deadline", async () => {
  const { signal, settle } = patienceSignal(undefined, 30);
  assert.equal(signal.aborted, false);
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(signal.aborted, true);
  settle();
});

test("settling the patience signal stops the deadline", async () => {
  const { signal, settle } = patienceSignal(undefined, 30);
  settle();
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(signal.aborted, false);
});

test("the patience signal follows the caller's abort", () => {
  const caller = new AbortController();
  const { signal, settle } = patienceSignal(caller.signal, 10_000);
  caller.abort();
  assert.equal(signal.aborted, true);
  settle();
});

test("each request reports the models that actually answered", async () => {
  assert.equal(answeredModelId("gemma"), "gemma"); // outside a request
  const one = await runWithModelTrace(async () => {
    recordAnsweringModel("gemini-flash-lite-latest");
    return answeredModelId("gemma");
  });
  assert.equal(one, "gemini-flash-lite-latest");
  const both = await runWithModelTrace(async () => {
    recordAnsweringModel("gemma-4-26b-a4b-it");
    await new Promise((r) => setTimeout(r, 5));
    recordAnsweringModel("gemini-flash-lite-latest");
    return answeredModelId("gemma");
  });
  assert.equal(both, "gemma-4-26b-a4b-it + gemini-flash-lite-latest");
  const none = await runWithModelTrace(async () => answeredModelId("gemma"));
  assert.equal(none, "gemma");
});
