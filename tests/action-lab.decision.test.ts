import { test } from "node:test";
import assert from "node:assert/strict";
import { analyseDecision, classifyDecision } from "@/lib/action-lab/decision";

const base = { currentScore: 1320, targetScore: 1500, weeklyHours: 14, budgetBdt: 180000, targetCountry: "United States" };

test("each preset change is recognised as its own kind", () => {
  assert.equal(classifyDecision({ ...base, event: "My SAT date moved six weeks earlier." }), "test-earlier");
  assert.equal(classifyDecision({ ...base, event: "My weekly study time dropped from 14 to 8 hours." }), "hours-down");
  assert.equal(classifyDecision({ ...base, event: "I want to switch my target country from the US to Canada." }), "country");
  assert.equal(classifyDecision({ ...base, event: "I scored 1410 on my latest mock" }), "score-up");
  assert.equal(classifyDecision({ ...base, event: "My family budget was cut" }), "budget-down");
});

test("different changes produce different advice, not one canned paragraph", () => {
  const events = ["My SAT date moved six weeks earlier.", "My weekly study time dropped from 14 to 8 hours.", "I want to switch my target country from the US to Canada."];
  const results = events.map((event) => analyseDecision({ ...base, event }, "en"));
  assert.equal(new Set(results.map((r) => r.summary)).size, 3);
  assert.equal(new Set(results.map((r) => r.nextAction)).size, 3);
  assert.equal(new Set(results.map((r) => r.changes[0].area + r.changes[1].after)).size, 3);
});

test("the advice uses the student's own numbers", () => {
  const earlier = analyseDecision({ ...base, event: "My SAT date moved earlier" }, "en");
  assert.match(earlier.summary, /180-point gap/);
  assert.match(earlier.summary, /14 h\/week/);
  const fewer = analyseDecision({ ...base, weeklyHours: 8, event: "My weekly study time dropped from 14 to 8 hours." }, "en");
  assert.match(fewer.summary, /8 h\/week/);
  assert.match(fewer.changes[0].after, /4 h test/);
});

test("the destination country is read from the sentence, not the form", () => {
  const result = analyseDecision({ ...base, event: "Switch from the US to Canada" }, "en");
  assert.equal(result.country, "Canada");
  assert.match(result.summary, /Canada/);
  assert.match(result.changes[0].after, /IELTS first/);
});

test("the indicator moves with the inputs and stays in range", () => {
  const fewer = analyseDecision({ ...base, weeklyHours: 6, event: "study time dropped" }, "en");
  const more = analyseDecision({ ...base, weeklyHours: 20, event: "more study time each week" }, "en");
  assert.ok(more.probabilityAfter > fewer.probabilityAfter);
  for (const r of [fewer, more]) assert.ok(r.probabilityAfter >= 8 && r.probabilityAfter <= 82);
  assert.equal(fewer.risk, "higher");
});

test("Bengali requests get Bengali advice", () => {
  const result = analyseDecision({ ...base, event: "আমার SAT পরীক্ষা এগিয়ে এসেছে" }, "bn");
  assert.equal(result.kind, "test-earlier");
  assert.match(result.summary, /[\u0980-\u09FF]/);
});

test("hours stated in the sentence override a stale form value", () => {
  const result = analyseDecision({ ...base, weeklyHours: 14, event: "My weekly study time dropped from 14 to 8 hours." }, "en");
  assert.match(result.summary, /With 8 h\/week/);
  assert.match(result.changes[0].after, /^4 h test · 2 h project · 2 h applications$/);
});
