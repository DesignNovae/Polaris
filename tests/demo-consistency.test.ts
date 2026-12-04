import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import scholarships from "../data/scholarships.json";
import { awardMatchesLevel, rankScholarshipList, type RawScholarship } from "@/lib/affordability/scholarship-rank";
import { DEMO_ROADMAP_DOC, DEMO_USER } from "@/lib/demo/polaris";
import { DEMO_COHORT, demoPassport, demoPassportAchievements, demoXp } from "@/lib/demo/new-surfaces";

const pool = scholarships as RawScholarship[];

test("undergraduates are never offered postgraduate awards", () => {
  const ids = pool.filter((s) => awardMatchesLevel(s.level, "undergrad")).map((s) => s.id);
  for (const postgrad of ["chevening", "rhodes", "daad", "fulbright", "gates-cambridge", "commonwealth"]) {
    assert.ok(!ids.includes(postgrad), `${postgrad} offered to an undergraduate`);
  }
  for (const undergrad of ["mit-need-based", "yale-need-based", "nus-asean"]) assert.ok(ids.includes(undergrad));
  const ranked = rankScholarshipList(pool, "USA", 2_000_000, "undergrad");
  assert.ok(ranked.length > 0 && ranked.every((s) => ids.includes(s.id)));
});

test("postgraduate filtering keeps graduate awards", () => {
  assert.equal(awardMatchesLevel("master's,phd", "masters"), true);
  assert.equal(awardMatchesLevel("graduate", "phd"), true);
  assert.equal(awardMatchesLevel("undergraduate", "masters"), false);
  assert.equal(awardMatchesLevel("master's", "undecided"), true);
});

test("the demo passport describes the demo student, with no invented evidence", () => {
  const passport = demoPassport();
  assert.equal(passport.displayName, DEMO_USER.name);
  assert.equal(passport.published, false);
  assert.equal(passport.views, 0);
  const sat = DEMO_ROADMAP_DOC.config.currentScores?.["sat-total"];
  const ielts = DEMO_ROADMAP_DOC.config.currentScores?.["ielts-overall"];
  assert.ok(passport.claims.some((c) => c.claim === `SAT ${sat}`));
  assert.ok(passport.claims.some((c) => c.claim === `IELTS Academic ${ielts}`));
  for (const c of passport.claims) {
    assert.equal(c.status, "unevidenced");
    assert.equal("proofUrl" in c, false);
  }
  assert.ok(demoPassportAchievements().every((a) => a.earnedAt));
});

test("the demo cohort places the same student", () => {
  const you = Object.fromEntries(DEMO_COHORT.metrics.map((m) => [m.metric, m.you]));
  assert.equal(you.gpa, 3.8);
  assert.equal(you.testPercentile, 84);
  assert.equal(DEMO_COHORT.tier, "elite");
  for (const metric of DEMO_COHORT.metrics) assert.equal(metric.buckets.filter((b) => b.contains).length, 1);
});

test("the demo XP week is this week and adds up", () => {
  const now = new Date("2026-12-04T10:00:00Z"); // a Friday
  const xp = demoXp(now);
  assert.equal(xp.weekDays[0].day, "2026-11-30");
  assert.equal(xp.weekDays[4].earned, xp.today);
  assert.equal(xp.weekDays[5].earned + xp.weekDays[6].earned, 0);
  assert.equal(xp.week, xp.weekDays.reduce((sum, d) => sum + d.earned, 0));
});

test("no demo data links to placeholder or unowned domains", () => {
  const dir = "lib/demo";
  for (const file of readdirSync(dir)) {
    const text = readFileSync(`${dir}/${file}`, "utf8");
    assert.doesNotMatch(text, /example\.(org|com)|polaris\.app|lorem ipsum/i, file);
  }
});
