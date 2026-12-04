import type { UiDeadline } from "@/components/app/DeadlinesClient";
import { demoDeadlines } from "./polaris";
import { isDemoPath } from "./request";

// v2: the seed became date-relative; a v1 copy holds the old fixed dates.
export const DEMO_DEADLINES_KEY = "polaris.demo.deadlines.v2";

export type NewDeadline = Pick<UiDeadline, "date" | "title" | "kind" | "type" | "priority" | "checklist" | "reminderDays">
  & Partial<Pick<UiDeadline, "universityId" | "universityName" | "officialLink" | "notes">>;

/** The demo calendar as stored in this browser, seeded on first use. */
export function readDemoDeadlines(): UiDeadline[] {
  try {
    const saved = localStorage.getItem(DEMO_DEADLINES_KEY);
    if (saved !== null) return JSON.parse(saved) as UiDeadline[];
  } catch { /* fall through to the seed */ }
  return demoDeadlines();
}

export function writeDemoDeadlines(items: UiDeadline[]): void {
  try { localStorage.setItem(DEMO_DEADLINES_KEY, JSON.stringify(items)); } catch { /* storage full or blocked */ }
}

/**
 * Add a deadline from anywhere in the workspace. Signed in, it is saved to the
 * account; on the public demo it joins the demo calendar in this browser, so
 * "Add to deadlines" works there too instead of failing on a missing session.
 */
export async function createDeadline(input: NewDeadline): Promise<{ ok: true } | { ok: false; error: string }> {
  if (isDemoPath()) {
    const items = readDemoDeadlines();
    const duplicate = items.some((item) => item.title === input.title && item.date === input.date);
    if (!duplicate) {
      writeDemoDeadlines([...items, {
        id: crypto.randomUUID(),
        status: "pending",
        notes: "",
        source: "user",
        ...input,
      }]);
    }
    return { ok: true };
  }
  const response = await fetch("/api/deadlines", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  if (response.ok) return { ok: true };
  const data = await response.json().catch(() => ({})) as { error?: string };
  return { ok: false, error: data.error || "The deadline could not be added." };
}
