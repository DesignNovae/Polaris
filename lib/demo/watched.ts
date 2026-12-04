import { isDemoPath } from "./request";

export type WatchedItem = {
  ref: string;
  title: string;
  plays: number;
  lastWatchedAt: string;
};

const KEY = "polaris.demo.watched.v1";

function readLocal(): WatchedItem[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || "[]") as unknown;
    return Array.isArray(parsed) ? parsed as WatchedItem[] : [];
  } catch {
    return [];
  }
}

/**
 * Watch history, newest first. Signed in it lives in the account; the public
 * demo keeps it in this browser so "Continue watching" works there too.
 */
export async function loadWatched(): Promise<WatchedItem[]> {
  if (isDemoPath()) return readLocal();
  const response = await fetch("/api/resources/watched");
  if (!response.ok) return [];
  const rows = await response.json() as unknown;
  return Array.isArray(rows) ? rows as WatchedItem[] : [];
}

export async function recordWatched(ref: string, title: string): Promise<void> {
  if (isDemoPath()) {
    const current = readLocal();
    const existing = current.find((item) => item.ref === ref);
    const updated: WatchedItem = { ref, title, plays: (existing?.plays ?? 0) + 1, lastWatchedAt: new Date().toISOString() };
    try { localStorage.setItem(KEY, JSON.stringify([updated, ...current.filter((item) => item.ref !== ref)].slice(0, 50))); } catch { /* storage blocked */ }
    return;
  }
  await fetch("/api/resources/watched", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ref, title }),
  });
}
