/**
 * The 7-day Elite trial every new student is invited to.
 *
 * A trial is an ordinary Elite term with an end date: `subscription.expiresAt`
 * is what `effectivePlan()` already reads on every session, so access ends on
 * its own when the week is over - no cron, no webhook, no second code path
 * deciding who is Elite.
 *
 * Eligibility is deliberately narrow: a student on Free who has never had a
 * trial and never paid. Activation is one conditional update, so two tabs (or
 * a replayed request) cannot grant a second week.
 */

import { ObjectId } from "mongodb";
import { getDb } from "@/lib/db/mongodb";
import type { DbUser } from "@/lib/db/collections";
import { effectivePlan } from "./effective-plan";

export const TRIAL_DAYS = 7;
/** "Maybe later" hides the invitation this long before it is offered again. */
export const TRIAL_SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;

export type TrialState = {
  /** May start a trial now. */
  eligible: boolean;
  /** Eligible, and not snoozed: open the invitation on its own. */
  invite: boolean;
  /** A trial is running: when it ends (ISO-8601). */
  endsAt: string | null;
  days: number;
};

type TrialUser = Pick<DbUser, "plan" | "subscription" | "role"> & {
  trial?: DbUser["trial"];
};

function hasPaid(user: TrialUser): boolean {
  const s = user.subscription;
  return Boolean(s?.tranId || s?.valId || s?.priceMinor);
}

export function trialState(user: TrialUser, now = Date.now()): TrialState {
  const running =
    user.trial?.endsAt && Date.parse(user.trial.endsAt) > now ? user.trial.endsAt : null;
  const eligible =
    user.role === "student" &&
    effectivePlan(user) === "free" &&
    !user.trial?.activatedAt &&
    !hasPaid(user);
  const snoozed =
    !!user.trial?.dismissedAt && now - Date.parse(user.trial.dismissedAt) < TRIAL_SNOOZE_MS;
  return { eligible, invite: eligible && !snoozed, endsAt: running, days: TRIAL_DAYS };
}

export type ActivateResult =
  | { ok: true; endsAt: string }
  | { ok: false; reason: "not-eligible" };

export async function activateTrial(userId: string, now = new Date()): Promise<ActivateResult> {
  const db = await getDb();
  const users = db.collection<DbUser>("users");
  const user = await users.findOne({ _id: new ObjectId(userId) });
  if (!user || !trialState(user, now.getTime()).eligible) return { ok: false, reason: "not-eligible" };

  const endsAt = new Date(now.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000).toISOString();
  // Conditional on the trial still being unclaimed: the single guard against a
  // double grant, whatever happened between the read above and this write.
  const res = await users.updateOne(
    { _id: user._id, "trial.activatedAt": { $exists: false } },
    {
      $set: {
        plan: "elite",
        subscription: {
          provider: "manual",
          status: "trial",
          planId: "elite",
          startedAt: now.toISOString(),
          expiresAt: endsAt,
        },
        "trial.activatedAt": now.toISOString(),
        "trial.endsAt": endsAt,
      },
    },
  );
  if (res.modifiedCount !== 1) return { ok: false, reason: "not-eligible" };
  return { ok: true, endsAt };
}

export async function snoozeTrialInvite(userId: string, now = new Date()): Promise<void> {
  const db = await getDb();
  await db.collection<DbUser>("users").updateOne(
    { _id: new ObjectId(userId) },
    { $set: { "trial.dismissedAt": now.toISOString() } },
  );
}
