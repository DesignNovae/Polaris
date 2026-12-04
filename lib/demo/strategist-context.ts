import { DEMO_ROADMAP_DOC, DEMO_USER, demoDeadlines } from "./polaris";

/**
 * Everything the demo Strategist knows about the demo student, as one brief.
 *
 * The demo endpoint used to send the model only the question and a list of
 * recent clicks, so it answered generically and even asked the student for
 * their SAT score and target - facts the demo shows on screen. The signed-in
 * Strategist reads the real profile; this gives the demo the same footing.
 */
export function demoStudentBrief(now: Date = new Date()): string {
  const config = DEMO_ROADMAP_DOC.config;
  const missions = DEMO_ROADMAP_DOC.branches
    .flatMap((branch) => branch.nodes.map((node) => `${node.title} (${branch.title}, ${node.status})`))
    .slice(0, 8);
  const upcoming = demoDeadlines(now)
    .filter((item) => item.status !== "done")
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 5)
    .map((item) => {
      const days = Math.round((Date.parse(`${item.date}T00:00:00Z`) - now.getTime()) / 86_400_000);
      return `${item.title} - in ${Math.max(0, days)} days (${item.date})`;
    });

  return [
    `Student: ${DEMO_USER.name}, ${DEMO_USER.country}. HSC, ${config.currentYear} (final school year).`,
    `Goal: undergraduate Computer Science at elite-tier universities, mainly the US; open to Canada, the UK and Germany.`,
    `Academics: GPA 3.80 (target ${config.academicTarget}).`,
    `Tests: SAT ${config.currentScores?.["sat-total"]} now, target 1500 (about the 84th percentile now; recent admits sit near the 95th). IELTS ${config.currentScores?.["ielts-overall"]} now, target 7.5.`,
    `Time: ${config.availableHoursPerWeek} hours a week for this plan. Family budget for tests and applications: about BDT 180,000.`,
    `Self-identified weak areas: ${config.weakAreas}.`,
    `Profile vs. recent admits: 3 sustained extracurriculars (admits ~7); 1 research or shipped project (admits ~6).`,
    `Illustrative planning indicator for MIT: 41%. This is not an admission probability.`,
    `Test facts: the SAT is the digital SAT (Bluebook app) with two sections, Reading and Writing and Math, each in two adaptive modules; a calculator is allowed on all of Math, and there is no essay. IELTS Academic has Listening, Reading, Writing and Speaking, banded 0-9.`,
    `Current roadmap missions: ${missions.join("; ")}.`,
    `Upcoming deadlines: ${upcoming.join("; ")}.`,
  ].join("\n");
}
