/**
 * Seed data for the three surfaces added to the workspace nav.
 *
 * The public demo has no database, so each of these stands in for what a real
 * account would compute. They are shaped exactly like the live payloads so the
 * same components render both, and the figures are plausible rather than
 * flattering - a demo that shows a perfect student teaches nothing.
 */

import { DEMO_USER } from "./polaris";
import { isComingSoon } from "@/lib/coming-soon";

/* ── Passport ── */

/**
 * The demo student's passport, built from the same profile the rest of the
 * demo shows (GPA 3.80, SAT 1320, IELTS 6.5, a flagship project in progress).
 * No artifact is attached to any of them, so every claim is honestly
 * unevidenced - the page exists to show that, not to hide it. Nothing here
 * links to a placeholder URL, and it is not published, so there is no share
 * link or view count to invent.
 */
export function demoPassport(now: Date = new Date()) {
  const added = (daysAgo: number) => new Date(now.getTime() - daysAgo * 86_400_000).toISOString();
  return {
    slug: "",
    published: false,
    displayName: DEMO_USER.name,
    headline: "HSC (Class 12), Bangladesh · applying for undergraduate Computer Science",
    summary:
      "Each claim shows whether an artifact backs it. Nothing is attached yet, so every claim is listed as unevidenced rather than hidden.",
    showUnevidenced: true,
    views: 0,
    claims: [
      { id: "gpa", status: "unevidenced" as const, claim: "HSC GPA 3.80", proofType: "Transcript", addedAt: added(40) },
      { id: "sat", status: "unevidenced" as const, claim: "SAT 1320", proofType: "Score report", addedAt: added(28) },
      { id: "ielts", status: "unevidenced" as const, claim: "IELTS Academic 6.5", proofType: "Test report form", addedAt: added(21) },
      { id: "project", status: "unevidenced" as const, claim: "Building a flagship computer science project (in progress)", proofType: "Repository", addedAt: added(9) },
    ],
  };
}

/** Achievements the demo student has earned, as the passport lists them. */
export function demoPassportAchievements(now: Date = new Date()) {
  return demoBadges(now)
    .filter((badge) => badge.earnedAt)
    .map((badge) => ({ id: badge.id, claim: badge.claim, signal: badge.signal, earnedAt: badge.earnedAt as string }));
}

/* ── Cohort ── */

/** A believable spread: the demo student is strong but not top of every metric. */
export const DEMO_COHORT = {
  suppressed: false as const,
  cohortSize: 148,
  tier: "elite",
  country: null,
  metrics: [
    {
      metric: "gpa", label: "GPA (4.0 scale)", you: 3.8, percentile: 74,
      median: 3.55, quartiles: [3.28, 3.81] as [number, number],
      buckets: [
        { label: "0.0-2.5", count: 6, contains: false },
        { label: "2.5-3.0", count: 19, contains: false },
        { label: "3.0-3.4", count: 38, contains: false },
        { label: "3.4-3.7", count: 44, contains: false },
        { label: "3.7-4.0", count: 41, contains: true },
      ],
    },
    {
      metric: "testPercentile", label: "Test percentile", you: 84, percentile: 61,
      median: 74, quartiles: [58, 90] as [number, number],
      buckets: [
        { label: "0-25", count: 11, contains: false },
        { label: "25-50", count: 24, contains: false },
        { label: "50-75", count: 41, contains: false },
        { label: "75-90", count: 46, contains: true },
        { label: "90-100", count: 26, contains: false },
      ],
    },
    {
      metric: "ecCount", label: "Activity count", you: 3, percentile: 30,
      median: 4, quartiles: [3, 6] as [number, number],
      buckets: [
        { label: "0-2", count: 21, contains: false },
        { label: "2-4", count: 43, contains: true },
        { label: "4-6", count: 47, contains: false },
        { label: "6-8", count: 27, contains: false },
        { label: "8-10", count: 10, contains: false },
      ],
    },
    {
      metric: "research", label: "Research signal", you: 1, percentile: 12,
      median: 4, quartiles: [3, 6] as [number, number],
      buckets: [
        { label: "0-2", count: 26, contains: true },
        { label: "2-4", count: 51, contains: false },
        { label: "4-6", count: 39, contains: false },
        { label: "6-8", count: 22, contains: false },
        { label: "8-10", count: 10, contains: false },
      ],
    },
  ],
};

/* ── Achievements ─────────────────────────────────────────────────────────
   A mid-journey student: enough earned that the shelf has something to show,
   enough locked that the progress rings are visible. Numbers are consistent
   with each other - the level matches the total, the week sums to the week
   figure - because a demo that does not add up is worse than no demo. */

const DEMO_XP_BASE = {
  total: 1240,
  today: 65,
  dailyCap: 150,
  weeklyGoal: 400,
  level: {
    level: 4,
    name: "Open water",
    floor: 800,
    ceiling: 1400,
    into: 440,
    remaining: 160,
    percent: 73,
  },
};

/**
 * This week's points, Monday to Sunday, dated relative to today. Days after
 * today are zero and today carries the `today` figure, so the chart, the week
 * total and the percentage always agree.
 */
export function demoXp(now: Date = new Date()) {
  const dayIndex = (now.getUTCDay() + 6) % 7; // Monday = 0
  const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - dayIndex));
  const earlier = [90, 150, 0, 50, 40, 0, 0];
  const weekDays = Array.from({ length: 7 }, (_, i) => ({
    day: new Date(monday.getTime() + i * 86_400_000).toISOString().slice(0, 10),
    earned: i < dayIndex ? earlier[i] : i === dayIndex ? DEMO_XP_BASE.today : 0,
  }));
  const week = weekDays.reduce((sum, d) => sum + d.earned, 0);
  return {
    ...DEMO_XP_BASE,
    week,
    weekPercent: Math.min(100, Math.round((week / DEMO_XP_BASE.weeklyGoal) * 100)),
    weekDays,
  };
}

/** Badges, earned ones dated relative to today. */
export function demoBadges(now: Date = new Date()) {
  const ago = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();
  return [
  {
    id: "timed-sections-10",
    title: "Ten timed sections",
    claim: "Completed 10 practice exam sections under timed conditions",
    signal: "Ten separate sections started and submitted inside their time limit in Polaris.",
    gap: "Practice performance only. It is not an official score and does not predict one.",
    tier: "foundation" as const,
    earnedAt: ago(34),
  },
  {
    id: "evidence-15",
    title: "Fifteen pieces of evidence",
    claim: "Logged 15 pieces of evidence against a study plan",
    signal: "Fifteen separate artifacts or results attached to specific roadmap milestones.",
    gap: "Polaris records that evidence was attached; it does not audit the artifacts themselves.",
    tier: "foundation" as const,
    earnedAt: ago(26),
  },
  {
    id: "scores-8",
    title: "Eight results tracked",
    claim: "Logged 8 practice results against a study plan",
    signal: "Eight practice results recorded and used to update the plan.",
    gap: "Counts that results were recorded, not what they were.",
    tier: "foundation" as const,
    earnedAt: ago(19),
  },
  {
    id: "full-exams-3",
    title: "Three full papers",
    claim: "Sat 3 complete full-length practice examinations end to end",
    signal: "Three exams carried through every stage to submission, without abandoning the session.",
    gap: "Says nothing about the marks achieved.",
    tier: "sustained" as const,
    earnedAt: ago(12),
  },
  {
    id: "streak-30",
    title: "Thirty days running",
    claim: "Studied on 30 consecutive days",
    signal: "Thirty unbroken days on which the student completed real planned work, recorded automatically.",
    gap: "Counts days with activity, not hours spent.",
    tier: "sustained" as const,
    earnedAt: null, have: 22, need: 30,
  },
  {
    id: "roadmap-nodes-25",
    title: "Twenty-five milestones",
    claim: "Completed 25 milestones on a structured study roadmap",
    signal: "Twenty-five distinct roadmap nodes marked complete against a plan generated for this student's targets.",
    gap: "Completion is student-reported for milestones with no attached artifact.",
    tier: "sustained" as const,
    earnedAt: null, have: 18, need: 25,
  },
  {
    id: "tasks-50",
    title: "Fifty tasks done",
    claim: "Completed 50 planned study tasks",
    signal: "Fifty tasks from a generated study plan marked complete, one at a time, over weeks.",
    gap: "Completion is student-reported for tasks with no attached artifact.",
    tier: "sustained" as const,
    earnedAt: null, have: 31, need: 50,
  },
  {
    id: "replans-5",
    title: "Five course corrections",
    claim: "Revised the study plan 5 times in response to results",
    signal: "Five plan adaptations accepted after new scores or evidence changed the picture.",
    gap: "Shows responsiveness to feedback, not the quality of the resulting plan.",
    tier: "sustained" as const,
    earnedAt: null, have: 3, need: 5,
  },
  {
    id: "verified-claims-5",
    title: "Five backed claims",
    claim: "Published 5 passport claims, each backed by a linked artifact",
    signal: "Five claims on this passport carry a working link to the work they describe.",
    gap: "Polaris checks that a link is present, not that the artifact is genuine.",
    tier: "foundation" as const,
    earnedAt: null, have: 2, need: 5,
  },
  {
    id: "timed-sections-40",
    title: "Forty timed sections",
    claim: "Completed 40 practice exam sections under timed conditions",
    signal: "Forty separate timed sections submitted in Polaris, across the student's chosen exams.",
    gap: "Measures sustained practice volume, not accuracy or readiness.",
    tier: "distinguished" as const,
    earnedAt: null, have: 17, need: 40,
  },
  {
    id: "streak-100",
    title: "A hundred days",
    claim: "Studied on 100 consecutive days",
    signal: "One hundred unbroken days of recorded work in Polaris.",
    gap: "Counts days with activity, not hours spent.",
    tier: "distinguished" as const,
    earnedAt: null, have: 22, need: 100,
  },
  ];
}

/* A wallet mid-journey: enough to afford a freeze, not an accent, so the demo
   shows both an available purchase and a blocked one. */
const DEMO_WALLET_ALL = {
  balance: 49,
  lifetime: 49,
  owned: [] as string[],
  activeAccent: null as string | null,
  purchasedFreezes: 0,
  toNextCoin: 15,
  shop: [
    {
      id: "freeze",
      kind: "freeze" as const,
      name: "Streak freeze",
      description:
        "Banks one more freeze. A missed day spends it instead of resetting your streak.",
      cost: 30,
      repeatable: true,
      owned: false,
      blocked: null as string | null,
    },
    {
      id: "accent-oxblood",
      kind: "accent" as const,
      name: "Oxblood passport",
      description:
        "Changes the accent on your public passport - the page a recommender opens.",
      cost: 60,
      repeatable: false,
      owned: false,
      blocked: "You need 11 more coins." as string | null,
      accent: { ink: "#7C2B2B", wash: "rgba(124,43,43,0.08)", label: "Oxblood" },
    },
    {
      id: "accent-verdigris",
      kind: "accent" as const,
      name: "Verdigris passport",
      description:
        "Changes the accent on your public passport - the page a recommender opens.",
      cost: 60,
      repeatable: false,
      owned: false,
      blocked: "You need 11 more coins." as string | null,
      accent: { ink: "#2F5E55", wash: "rgba(47,94,85,0.08)", label: "Verdigris" },
    },
    {
      id: "accent-indigo",
      kind: "accent" as const,
      name: "Indigo passport",
      description:
        "Changes the accent on your public passport - the page a recommender opens.",
      cost: 60,
      repeatable: false,
      owned: false,
      blocked: "You need 11 more coins." as string | null,
      accent: { ink: "#2E3D6B", wash: "rgba(46,61,107,0.08)", label: "Indigo" },
    },
  ],
};

/** The demo wallet, without items whose feature is switched off (lib/coming-soon). */
export const DEMO_WALLET = {
  ...DEMO_WALLET_ALL,
  shop: DEMO_WALLET_ALL.shop.filter((item) => item.kind !== "accent" || !isComingSoon("passport")),
};

/** The top-bar summary for the demo shell. Derived from DEMO_XP_BASE/DEMO_WALLET so
    the bar and the achievements page can never show different numbers. */
export const DEMO_PROGRESS = {
  level: DEMO_XP_BASE.level.level,
  levelName: DEMO_XP_BASE.level.name,
  levelPercent: DEMO_XP_BASE.level.percent,
  points: DEMO_XP_BASE.total,
  today: DEMO_XP_BASE.today,
  dailyCap: DEMO_XP_BASE.dailyCap,
  coins: DEMO_WALLET.balance,
};
