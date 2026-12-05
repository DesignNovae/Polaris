/**
 * Features that are built but switched off for now.
 *
 * One list drives every surface: the sidebar shows them as disabled
 * "Soon" items, their pages show a coming-soon screen, the keyboard
 * shortcuts skip them, and anything that only makes sense with them on
 * (the passport colour accents in the coin shop) is hidden. Removing an id
 * here turns the feature back on everywhere at once.
 *
 * Already-published passport links (/p/<slug>) keep working: they were
 * shared with real readers and must not break.
 */

export type ComingSoonId = "passport" | "cohort";

export const COMING_SOON: ReadonlySet<string> = new Set<ComingSoonId>(["passport", "cohort"]);

export function isComingSoon(id: string): boolean {
  return COMING_SOON.has(id);
}
