import type { RoadmapDoc } from "@/lib/roadmap/types";
import { isDemoPath } from "@/lib/demo/request";

/**
 * Ask Polaris to adapt the roadmap for a stated reason.
 *
 * Signed in, the server replans and saves. The public demo runs the same
 * replan on the demo student's roadmap and keeps the result in the browser.
 */
export async function adaptRoadmap(reason: string): Promise<{ ok: true; doc: RoadmapDoc } | { ok: false; error: string }> {
  // The demo runs the same Strategist replan through its public route.
  const url = isDemoPath() ? "/api/demo/roadmap/adapt" : "/api/roadmap/v2/adapt";
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ reason }),
  });
  const data = await response.json().catch(() => ({})) as { doc?: RoadmapDoc; error?: string };
  if (response.ok && data.doc) return { ok: true, doc: data.doc };
  return { ok: false, error: data.error ?? "Couldn't adapt the roadmap - try again" };
}
