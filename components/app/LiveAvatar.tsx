"use client";

import { Avatar } from "./ui";
import { useLiveAvatar } from "@/lib/avatars/live";

/**
 * An avatar that follows the student's current picture everywhere it shows:
 * it starts from the server's (or demo's) picture and switches the moment
 * the uploader or header announces a new one.
 */
export function LiveAvatar({ fallback, initials, size = 36, ring }: { fallback?: string; initials: string; size?: number; ring?: boolean }) {
  const src = useLiveAvatar(fallback ?? "");
  return <Avatar initials={initials} src={src || undefined} size={size} ring={ring} />;
}
