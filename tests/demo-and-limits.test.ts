import { test } from "node:test";
import assert from "node:assert/strict";
import { limitDenied, pingLimiterStore } from "@/lib/ratelimit";
import { demoAt, demoDay } from "@/lib/demo/dates";
import { isDemoRequest } from "@/lib/demo/request";
import { isUnknownDemoSection } from "@/lib/demo/sections";

const NOW = new Date("2026-12-04T09:30:00.000Z");

test("an exhausted budget is a 429 with the route's own message", async () => {
  const res = limitDenied({ allowed: false, remaining: 0, resetAt: Date.now() + 60_000 }, "Action Lab limit reached.");
  assert.equal(res.status, 429);
  assert.deepEqual(await res.json(), { error: "Action Lab limit reached." });
  assert.equal(res.headers.get("X-RateLimit-Remaining"), "0");
  assert.ok(Number(res.headers.get("Retry-After")) >= 1);
});

test("an unreachable limiter store is a 503, never a plan-limit 429", async () => {
  const res = limitDenied(
    { allowed: false, remaining: 0, resetAt: Date.now() + 30_000, degraded: true },
    "Rate limit reached. Slow down for a few minutes.",
  );
  assert.equal(res.status, 503);
  const body = await res.json() as { error: string; code: string };
  assert.equal(body.code, "LIMITER_UNAVAILABLE");
  assert.doesNotMatch(body.error, /limit reached/i);
});

test("the degraded message follows the request language", async () => {
  const res = limitDenied({ allowed: false, remaining: 0, resetAt: Date.now(), degraded: true }, "x", "bn");
  const body = await res.json() as { error: string };
  assert.match(body.error, /[ঀ-৿]/);
});

test("demo days are offsets from today, not fixed calendar dates", () => {
  assert.equal(demoDay(0, NOW), "2026-12-04");
  assert.equal(demoDay(4, NOW), "2026-12-08");
  assert.equal(demoDay(-6, NOW), "2026-11-28");
  assert.equal(demoDay(30, NOW), "2027-01-03");
});

test("demo timestamps land on the offset day at the given UTC hour", () => {
  assert.equal(demoAt(2, 10, NOW), "2026-12-06T10:00:00.000Z");
  assert.equal(demoAt(0, 14, NOW), "2026-12-04T14:00:00.000Z");
});

test("only the explicit demo header marks a demo request", () => {
  assert.equal(isDemoRequest(new Request("http://x/api", { headers: { "x-polaris-demo": "1" } })), true);
  assert.equal(isDemoRequest(new Request("http://x/api", { headers: { "x-polaris-demo": "true" } })), false);
  assert.equal(isDemoRequest(new Request("http://x/api")), false);
});

test("unknown demo sections are recognised for a real 404", () => {
  assert.equal(isUnknownDemoSection("/demo/nope"), true);
  assert.equal(isUnknownDemoSection("/demo/strategist"), false);
  assert.equal(isUnknownDemoSection("/demo/roadmap"), false);
  assert.equal(isUnknownDemoSection("/demo/notices/"), false);
  assert.equal(isUnknownDemoSection("/demo"), false);
  assert.equal(isUnknownDemoSection("/roadmap"), false);
});

async function withRedisEnv<T>(env: { url?: string; token?: string }, fetchImpl: typeof fetch | null, run: () => Promise<T>): Promise<T> {
  const saved = { url: process.env.UPSTASH_REDIS_REST_URL, token: process.env.UPSTASH_REDIS_REST_TOKEN, fetch: globalThis.fetch };
  if (env.url === undefined) delete process.env.UPSTASH_REDIS_REST_URL; else process.env.UPSTASH_REDIS_REST_URL = env.url;
  if (env.token === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN; else process.env.UPSTASH_REDIS_REST_TOKEN = env.token;
  if (fetchImpl) globalThis.fetch = fetchImpl;
  try {
    return await run();
  } finally {
    if (saved.url === undefined) delete process.env.UPSTASH_REDIS_REST_URL; else process.env.UPSTASH_REDIS_REST_URL = saved.url;
    if (saved.token === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN; else process.env.UPSTASH_REDIS_REST_TOKEN = saved.token;
    globalThis.fetch = saved.fetch;
  }
}

test("keep-alive reports an unconfigured store without calling out", async () => {
  let called = false;
  const result = await withRedisEnv({}, (async () => { called = true; return new Response("[]"); }) as typeof fetch, pingLimiterStore);
  assert.deepEqual(result, { configured: false });
  assert.equal(called, false);
});

test("keep-alive writes one key to the store and reports it healthy", async () => {
  let sent: unknown = null;
  let url = "";
  const fake = (async (input: string | URL | Request, init?: RequestInit) => {
    url = String(input);
    sent = JSON.parse(String(init?.body));
    return new Response(JSON.stringify([{ result: "OK" }]), { status: 200 });
  }) as typeof fetch;
  const result = await withRedisEnv({ url: "https://example.upstash.io", token: "t" }, fake, pingLimiterStore);
  assert.equal(result.configured && result.ok, true);
  assert.equal(url, "https://example.upstash.io/pipeline");
  const [[command, key]] = sent as string[][];
  assert.equal(command, "SET");
  assert.equal(key, "polaris:keepalive");
});

test("keep-alive reports an unreachable store instead of throwing", async () => {
  const fake = (async () => { throw new TypeError("fetch failed"); }) as typeof fetch;
  const result = await withRedisEnv({ url: "https://gone.upstash.io", token: "t" }, fake, pingLimiterStore);
  assert.equal(result.configured, true);
  assert.equal(result.configured && !result.ok && result.error, "fetch failed");
});
