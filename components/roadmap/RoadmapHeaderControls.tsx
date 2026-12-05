"use client";

/**
 * The roadmap header's two controls.
 *
 * PlanActions: one capsule holding Targets, Adapt plan (the primary move)
 * and New setup. Starting over replaces the whole tree, so it asks inline
 * for a second click instead of opening the browser's confirm box.
 *
 * UnitRail: the schedule units (Year 1, Year 2, months…) as one slim
 * segmented rail. The selected unit sits under a sliding ink capsule and
 * every unit carries its real progress as a hairline along its base.
 */

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/cn";

const EASE = [0.16, 1, 0.3, 1] as const;

/* ─── actions ─── */

export function PlanActions({
  onTargets, onAdapt, onReset, targetCount,
}: {
  onTargets: () => void;
  onAdapt: () => void;
  onReset: () => void | Promise<void>;
  targetCount: number;
}) {
  const [armed, setArmed] = useState(false);
  const [resetting, setResetting] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);

  const quiet = "inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium text-ink-dim transition-colors duration-150 hover:bg-polaris-500/[0.09] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-polaris-400/60";

  return (
    <div className="inline-flex items-center gap-0.5 rounded-full bg-paper-card p-1 shadow-[0_1px_0_rgba(255,255,255,0.5)_inset,0_10px_24px_-18px_rgba(44,24,16,0.55)] ring-1 ring-inset ring-polaris-500/15 dark:shadow-none dark:ring-white/[0.1]">
      <button type="button" onClick={onTargets} className={quiet}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="0.8" fill="currentColor" /></svg>
        Targets
        {targetCount > 0 && (
          <span className="ml-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-polaris-500/[0.14] px-1 text-[10.5px] font-semibold tabular-nums text-polaris-700 dark:bg-polaris-400/20 dark:text-polaris-200">
            {targetCount}
          </span>
        )}
      </button>

      <button
        type="button"
        onClick={onAdapt}
        className="group relative inline-flex h-9 items-center gap-2 overflow-hidden rounded-full bg-gradient-to-b from-[#a8744b] to-polaris-700 px-4 text-[13px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_8px_18px_-10px_rgba(139,94,60,0.9)] transition-[filter,transform] duration-200 hover:brightness-110 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-polaris-300"
      >
        <span aria-hidden className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-[320%]" />
        <svg className="relative transition-transform duration-500 group-hover:rotate-90" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6.3 6.3l2.8 2.8M14.9 14.9l2.8 2.8M6.3 17.7l2.8-2.8M14.9 9.1l2.8-2.8" /></svg>
        <span className="relative">Adapt plan</span>
      </button>

      <span aria-hidden className="mx-1 h-5 w-px bg-polaris-500/15 dark:bg-white/[0.1]" />

      <AnimatePresence mode="popLayout" initial={false}>
        {armed ? (
          <motion.button
            key="confirm"
            type="button"
            initial={{ opacity: 0, filter: "blur(4px)" }}
            animate={{ opacity: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: EASE }}
            disabled={resetting}
            onClick={async () => {
              setResetting(true);
              try { await onReset(); } finally { setResetting(false); setArmed(false); }
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-rose-500/[0.12] px-3.5 text-[13px] font-semibold text-rose-700 transition-colors hover:bg-rose-500/[0.18] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60 disabled:opacity-60 dark:text-rose-300"
          >
            {resetting ? "Clearing…" : "Replace this plan?"}
          </motion.button>
        ) : (
          <motion.button
            key="reset"
            type="button"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={() => setArmed(true)}
            title="Start over with a new setup"
            className={quiet}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>
            New setup
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ─── unit rail ─── */

export type RailUnit = {
  key: string;
  label: string;
  /** "1/4", "Prepared", "Later" or "". */
  status: string;
  /** 0..1 of the unit's work done. */
  share: number;
  done: boolean;
  /** Holds the mission currently growing. */
  live: boolean;
};

export function UnitRail({
  units, selected, onSelect,
}: {
  units: RailUnit[];
  selected: number | null;
  onSelect: (index: number) => void;
}) {
  const reduce = useReducedMotion();
  const scroller = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const measure = () => setEdges({
      left: el.scrollLeft > 4,
      right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
    });
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => { el.removeEventListener("scroll", measure); ro.disconnect(); };
  }, [units.length]);

  // Keep the chosen unit in view when it changes (long monthly plans).
  useEffect(() => {
    if (selected === null) return;
    scroller.current?.querySelector<HTMLElement>(`[data-unit="${selected}"]`)
      ?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [selected, reduce]);

  const nudge = (dir: -1 | 1) => scroller.current?.scrollBy({ left: dir * 240, behavior: reduce ? "auto" : "smooth" });

  return (
    <div className="relative flex max-w-full items-center gap-1.5">
      {edges.left && <RailArrow dir={-1} onClick={() => nudge(-1)} />}
      <div
        ref={scroller}
        role="tablist"
        aria-label="Schedule units"
        className="flex min-w-0 items-center gap-0.5 overflow-x-auto rounded-full bg-paper-card p-1 ring-1 ring-inset ring-polaris-500/15 [scrollbar-width:none] dark:ring-white/[0.1] [&::-webkit-scrollbar]:hidden"
        style={{
          maskImage: `linear-gradient(90deg, ${edges.left ? "transparent" : "#000"}, #000 24px, #000 calc(100% - 24px), ${edges.right ? "transparent" : "#000"})`,
        }}
      >
        {units.map((u, i) => {
          const isSel = selected === i;
          return (
            <button
              key={u.key}
              type="button"
              role="tab"
              data-unit={i}
              aria-selected={isSel}
              onClick={() => onSelect(i)}
              className={cn(
                "relative inline-flex h-9 shrink-0 items-center gap-2 rounded-full px-3.5 text-[12.5px] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-polaris-400/60",
                isSel ? "text-paper" : "text-ink-dim hover:bg-polaris-500/[0.07] hover:text-ink",
              )}
            >
              {isSel && (
                <motion.span
                  layoutId="roadmap-unit-pill"
                  aria-hidden
                  className="absolute inset-0 rounded-full bg-ink shadow-[0_6px_16px_-8px_rgba(44,24,16,0.8)]"
                  transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 36 }}
                />
              )}
              <span className="relative flex items-center gap-1.5 font-semibold">
                {u.done ? (
                  <svg className={isSel ? "text-aurora-300" : "text-aurora-600 dark:text-aurora-300"} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-label="Complete"><path d="m5 12 5 5 9-10" /></svg>
                ) : u.live ? (
                  <span className="relative flex h-1.5 w-1.5" aria-label="In progress">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-polaris-400 opacity-60 motion-reduce:hidden" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-polaris-400" />
                  </span>
                ) : null}
                {u.label}
              </span>
              {u.status && (
                <span className={cn("relative text-[11.5px] tabular-nums", isSel ? "text-paper/60" : "text-ink-muted")}>{u.status}</span>
              )}
              {/* Real progress for this unit, drawn along its base. */}
              <span aria-hidden className="absolute inset-x-3.5 bottom-[5px] h-[2px] overflow-hidden rounded-full">
                <motion.span
                  className={cn("block h-full rounded-full", u.done ? "bg-aurora-500" : isSel ? "bg-polaris-300" : "bg-polaris-500/70")}
                  initial={{ width: 0 }}
                  animate={{ width: `${u.share > 0 ? Math.max(u.share * 100, 8) : 0}%` }}
                  transition={{ duration: reduce ? 0 : 0.8, ease: EASE, delay: reduce ? 0 : 0.15 + Math.min(i, 8) * 0.05 }}
                />
              </span>
            </button>
          );
        })}
      </div>
      {edges.right && <RailArrow dir={1} onClick={() => nudge(1)} />}
    </div>
  );
}

function RailArrow({ dir, onClick }: { dir: -1 | 1; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={dir < 0 ? "Earlier units" : "Later units"}
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-muted ring-1 ring-inset ring-polaris-500/15 transition-colors hover:bg-polaris-500/[0.08] hover:text-ink dark:ring-white/[0.1]"
    >
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={dir < 0 ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} />
      </svg>
    </button>
  );
}
