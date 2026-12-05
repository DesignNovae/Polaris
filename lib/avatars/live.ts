"use client";

/**
 * The signed-in student's current picture, shared by every avatar on screen.
 *
 * The header fetches the account once and announces it, and the uploader
 * announces every change, both through `polaris:avatarUpdated`. This store
 * remembers the last announcement, so an avatar that mounts later (another
 * page, a menu opened after load) shows the same picture straight away.
 */

import { useSyncExternalStore } from "react";

let current = "";
const listeners = new Set<() => void>();

if (typeof window !== "undefined") {
  window.addEventListener("polaris:avatarUpdated", (e) => {
    const url = (e as CustomEvent<{ url?: string }>).detail?.url;
    if (!url || url === current) return;
    current = url;
    listeners.forEach((fn) => fn());
  });
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

/** The latest announced picture, else `fallback` (the server's view of it). */
export function useLiveAvatar(fallback = ""): string {
  const live = useSyncExternalStore(subscribe, () => current, () => "");
  return live || fallback;
}
