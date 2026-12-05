import Link from "next/link";

/**
 * Shown in place of a feature that is built but switched off
 * (lib/coming-soon). Reached only by a direct link or an old bookmark:
 * the sidebar shows these features as disabled.
 */
export function ComingSoon({
  title,
  body,
  backHref,
  icon,
}: {
  title: string;
  body: string;
  backHref: string;
  icon: "passport" | "cohort";
}) {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center px-6 py-16 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-2xl bg-polaris-500/[0.12] text-polaris-600 ring-1 ring-inset ring-polaris-500/25 dark:text-polaris-300">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          {icon === "passport"
            ? <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4" />
            : <path d="M3 21h18M7 21V9M12 21V3M17 21v-7" />}
        </svg>
      </span>
      <span className="mt-6 inline-flex items-center rounded-full border border-polaris-500/30 bg-polaris-500/[0.08] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-polaris-700 dark:text-polaris-200">
        Coming soon
      </span>
      <h1 className="mt-4 font-serif text-[32px] font-bold leading-tight tracking-[-0.02em] text-ink">{title}</h1>
      <p className="mt-3 max-w-[46ch] text-[14px] leading-relaxed text-ink-dim">{body}</p>
      <Link
        href={backHref}
        className="mt-8 inline-flex h-10 items-center gap-2 rounded-full bg-ink px-5 text-[13px] font-semibold text-paper transition-colors hover:bg-polaris-700"
      >
        Back to your roadmap
      </Link>
    </div>
  );
}

export const COMING_SOON_COPY = {
  passport: {
    title: "Verified Student Passport",
    body: "One page you can send to a teacher or a committee, with every claim next to the proof behind it. We're finishing it now; your evidence and achievements keep counting toward it in the meantime.",
  },
  cohort: {
    title: "Benchmarks",
    body: "See where you stand against anonymised students aiming for the same universities, as a distribution rather than a ranking. We're finishing it now.",
  },
} as const;
