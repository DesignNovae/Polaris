"use client";

/**
 * Text that keeps one size in English and Bangla.
 *
 * The visible text changes with the language (translated in place by the
 * page translator, or passed in already translated); invisible copies of
 * every version hold the widest one's space. Buttons and links built with it
 * never resize, so nothing beside them moves when the language switches.
 */

import { translateUiText } from "@/lib/i18n/bengali";
import { cn } from "@/lib/cn";

export function StableText({
  text,
  variants,
  className,
  truncate,
}: {
  /** What to show now. */
  text: string;
  /** Every version it can take; defaults to the text and its Bangla. */
  variants?: string[];
  className?: string;
  truncate?: boolean;
}) {
  const sizers = [...new Set([text, ...(variants ?? [translateUiText(text)])])].filter(Boolean);
  const cell = cn("col-start-1 row-start-1", truncate && "truncate");
  return (
    // With truncate, the single column must be allowed to shrink: an `auto`
    // grid track grows to its text, so a max-width on the wrapper never
    // reached the ellipsis and long names spilled over what follows them.
    <span className={cn("inline-grid justify-items-center", truncate && "min-w-0 grid-cols-[minmax(0,1fr)] justify-items-stretch", className)}>
      <span className={cell}>{text}</span>
      {sizers.length > 1 && sizers.map((version) => (
        <span key={version} aria-hidden data-no-translate className={cn(cell, "invisible")}>{version}</span>
      ))}
    </span>
  );
}
