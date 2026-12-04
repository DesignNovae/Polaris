import type { RoadmapDoc } from "@/lib/roadmap/types";
import { roadmapStore } from "@/lib/roadmap/store";
import { DEMO_ROADMAP_DOC } from "@/lib/demo/polaris";
import { isDemoPath } from "@/lib/demo/request";

/**
 * Ask Polaris to adapt the roadmap for a stated reason.
 *
 * Signed in, the server replans and saves. The public demo has no saved
 * roadmap, so it records the adaptation on the in-browser demo roadmap - the
 * same thing the demo roadmap page's own "Adapt plan" does - instead of
 * failing on a missing session.
 */
export async function adaptRoadmap(reason: string): Promise<{ ok: true; doc: RoadmapDoc } | { ok: false; error: string }> {
  if (isDemoPath()) {
    const current = roadmapStore.get().doc ?? DEMO_ROADMAP_DOC;
    const doc: RoadmapDoc = {
      ...current,
      updatedAt: new Date(),
      adaptations: [...current.adaptations, { id: crypto.randomUUID(), reason, at: new Date() }],
    };
    return { ok: true, doc };
  }
  const response = await fetch("/api/roadmap/v2/adapt", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ reason }),
  });
  const data = await response.json().catch(() => ({})) as { doc?: RoadmapDoc; error?: string };
  if (response.ok && data.doc) return { ok: true, doc: data.doc };
  return { ok: false, error: data.error ?? "Couldn't adapt the roadmap - try again" };
}
