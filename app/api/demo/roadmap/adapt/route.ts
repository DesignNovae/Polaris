/**
 * POST /api/demo/roadmap/adapt
 *
 * The public demo's "Adapt plan": the same Strategist replan the signed-in
 * roadmap runs, applied to the demo student's roadmap and profile. Nothing
 * is saved; the browser keeps the result. Body: { reason?: string }
 */

import { z } from "zod";
import { parseJson, withErrorHandling, fail } from "@/lib/api/respond";
import { rateLimit, limitDenied, rateLimitHeaders, clientKey } from "@/lib/ratelimit";
import { adaptRoadmap } from "@/lib/roadmap/generate";
import { DEMO_ROADMAP_DOC } from "@/lib/demo/polaris";
import type { RoadmapDoc } from "@/lib/roadmap/types";
import type { StudentProfile } from "@/lib/profile";
import { BN_ERRORS, requestLanguage } from "@/lib/i18n/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 90;

const schema = z.object({ reason: z.string().max(2000).optional() });

const DEMO_PROFILE: StudentProfile = {
  grade: "late-hs",
  country: "Bangladesh",
  degree: "undergrad",
  gpa: 3.8,
  ecs: ["Community", "Research"],
  targetTier: "elite",
  testScores: { SAT: 1320, IELTS: 6.5 },
};

export const POST = withErrorHandling(async (req) => {
  const language = requestLanguage(req);
  const limit = await rateLimit(clientKey(req), "free", "public-demo");
  if (!limit.allowed) return limitDenied(limit, language === "bn" ? BN_ERRORS.demoLimit : "Public generation limit reached. Please retry in a few minutes.", language);
  const body = schema.parse(await parseJson(req).catch(() => ({})));
  // Always the canonical demo roadmap: the browser's copy is never trusted.
  const doc = structuredClone(DEMO_ROADMAP_DOC) as RoadmapDoc;
  const adapted = await adaptRoadmap(DEMO_PROFILE, doc, body.reason?.trim() || undefined, { language });
  if (!adapted) {
    return fail(422, language === "bn"
      ? "স্ট্র্যাটেজিস্ট একটি বৈধ পরিবর্তিত পরিকল্পনা তৈরি করতে পারেনি। আবার চেষ্টা করুন।"
      : "The Strategist couldn't produce a valid adaptation. Try again.");
  }
  return Response.json({ doc: adapted }, { headers: rateLimitHeaders(limit) });
});
