import { test } from "node:test";
import assert from "node:assert/strict";
import { groqComplete, groqConfig, groqStream } from "@/lib/llm/groq";

async function withGroq<T>(key: string | undefined, fetchImpl: typeof fetch | null, run: () => Promise<T>): Promise<T> {
  const saved = { key: process.env.GROQ_API_KEY, model: process.env.GROQ_MODEL, fetch: globalThis.fetch };
  if (key === undefined) delete process.env.GROQ_API_KEY; else process.env.GROQ_API_KEY = key;
  delete process.env.GROQ_MODEL;
  if (fetchImpl) globalThis.fetch = fetchImpl;
  try { return await run(); } finally {
    if (saved.key === undefined) delete process.env.GROQ_API_KEY; else process.env.GROQ_API_KEY = saved.key;
    if (saved.model === undefined) delete process.env.GROQ_MODEL; else process.env.GROQ_MODEL = saved.model;
    globalThis.fetch = saved.fetch;
  }
}

test("Groq stays off without a key and makes no request", async () => {
  let called = false;
  const result = await withGroq(undefined, (async () => { called = true; return new Response("{}"); }) as typeof fetch, async () => {
    assert.equal(groqConfig(), null);
    return groqComplete({ system: "s", messages: [{ role: "user", content: "hi" }] });
  });
  assert.equal(result, null);
  assert.equal(called, false);
});

test("a complete answer is read from the chat-completions reply", async () => {
  let sent: Record<string, unknown> = {};
  const fake = (async (_url: string | URL | Request, init?: RequestInit) => {
    sent = JSON.parse(String(init?.body));
    return new Response(JSON.stringify({ choices: [{ message: { content: " Hello there " } }] }), { status: 200 });
  }) as typeof fetch;
  const result = await withGroq("k", fake, () => groqComplete({ system: "be brief", messages: [{ role: "user", content: "hi" }], json: true }));
  assert.deepEqual(result, { text: "Hello there", model: "qwen/qwen3.8-27b" });
  assert.equal((sent.messages as Array<{ role: string }>)[0].role, "system");
  assert.deepEqual(sent.response_format, { type: "json_object" });
});

test("a streamed answer yields its text deltas in order", async () => {
  const sse = [
    'data: {"choices":[{"delta":{"content":"Hel"}}]}',
    'data: {"choices":[{"delta":{"content":"lo"}}]}',
    "data: [DONE]",
    "",
  ].join("\n");
  const fake = (async () => new Response(sse, { status: 200 })) as typeof fetch;
  const parts = await withGroq("k", fake, async () => {
    const out: string[] = [];
    for await (const delta of groqStream({ system: "s", messages: [{ role: "user", content: "hi" }] })) out.push(delta);
    return out;
  });
  assert.deepEqual(parts, ["Hel", "lo"]);
});

test("an overload from Groq surfaces its status for retry decisions", async () => {
  const fake = (async () => new Response("busy", { status: 503 })) as typeof fetch;
  await assert.rejects(
    withGroq("k", fake, () => groqComplete({ system: "s", messages: [{ role: "user", content: "hi" }] })),
    (error: { status?: number }) => error.status === 503,
  );
});
