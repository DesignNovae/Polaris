import { test } from "node:test";
import assert from "node:assert/strict";
import { trialState, TRIAL_SNOOZE_MS } from "@/lib/billing/trial";
import { effectivePlan } from "@/lib/billing/effective-plan";

const NOW = Date.parse("2026-12-05T12:00:00Z");
const fresh = { plan: "free" as const, role: "student" as const };

test("a new free student is invited", () => {
  const s = trialState(fresh, NOW);
  assert.equal(s.eligible, true);
  assert.equal(s.invite, true);
  assert.equal(s.days, 7);
  assert.equal(s.endsAt, null);
});

test("someone who paid, or already trialled, is never offered another week", () => {
  assert.equal(trialState({ ...fresh, subscription: { tranId: "T1", status: "expired" } }, NOW).eligible, false);
  assert.equal(trialState({ ...fresh, trial: { activatedAt: "2026-11-01T00:00:00Z", endsAt: "2026-11-08T00:00:00Z" } }, NOW).eligible, false);
  assert.equal(trialState({ plan: "pro" as const, role: "student" as const }, NOW).eligible, false);
  assert.equal(trialState({ ...fresh, role: "parent" as const }, NOW).eligible, false);
});

test("maybe-later rests the invitation for three days, then it returns", () => {
  const snoozedAt = new Date(NOW - 1000).toISOString();
  const s = trialState({ ...fresh, trial: { dismissedAt: snoozedAt } }, NOW);
  assert.equal(s.eligible, true);
  assert.equal(s.invite, false);
  const later = trialState({ ...fresh, trial: { dismissedAt: snoozedAt } }, NOW + TRIAL_SNOOZE_MS + 1000);
  assert.equal(later.invite, true);
});

test("a running trial reports its end, and access lapses to Free after it", () => {
  const endsAt = new Date(NOW + 2 * 86_400_000).toISOString();
  const user = {
    plan: "elite" as const,
    role: "student" as const,
    subscription: { provider: "manual" as const, status: "trial", expiresAt: endsAt },
    trial: { activatedAt: new Date(NOW - 5 * 86_400_000).toISOString(), endsAt },
  };
  assert.equal(trialState(user, NOW).endsAt, endsAt);
  assert.equal(trialState(user, NOW).eligible, false);
  assert.equal(effectivePlan(user), "elite");
  const lapsed = { ...user, subscription: { ...user.subscription, expiresAt: new Date(Date.now() - 1000).toISOString() } };
  assert.equal(effectivePlan(lapsed), "free");
  // Lapsed, but already used: still not offered again.
  assert.equal(trialState(lapsed, Date.now()).eligible, false);
});
