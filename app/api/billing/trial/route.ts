/**
 * GET  /api/billing/trial  - this student's trial state (eligible, invite, endsAt).
 * POST /api/billing/trial  - { action: "activate" | "snooze" }.
 */

import { z } from "zod";
import { fail, ok, parseJson, withErrorHandling } from "@/lib/api/respond";
import { requireSession } from "@/lib/authz";
import { getUserById } from "@/lib/db/collections";
import { activateTrial, snoozeTrialInvite, trialState } from "@/lib/billing/trial";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withErrorHandling(async () => {
  const session = await requireSession();
  const user = await getUserById(session.id);
  if (!user) return fail(404, "Account not found");
  return ok(trialState({ ...user, role: session.role }));
});

const Body = z.object({ action: z.enum(["activate", "snooze"]) });

export const POST = withErrorHandling(async (req) => {
  const session = await requireSession();
  const { action } = Body.parse(await parseJson(req));
  if (action === "snooze") {
    await snoozeTrialInvite(session.id);
    return ok({ snoozed: true });
  }
  const result = await activateTrial(session.id);
  if (!result.ok) return fail(409, "This account has already used its free Elite week, or already has a paid plan.");
  return ok({ activated: true, endsAt: result.endsAt });
});
