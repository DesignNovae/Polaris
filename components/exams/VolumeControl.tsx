"use client";

/**
 * Exam audio volume: a speaker button (mute) and a slider.
 *
 * One setting shared by mock-exam recordings and AI practice listening,
 * remembered in this browser, so a student sets it once and every exam
 * plays at that level.
 */

import { useCallback, useEffect, useState } from "react";
import { cn } from "@/lib/cn";

const KEY = "polaris.exam.volume";
const EVENT = "polaris:examVolume";

type VolumeState = { volume: number; muted: boolean };

function read(): VolumeState {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<VolumeState> | null;
    const volume = typeof raw?.volume === "number" && raw.volume >= 0 && raw.volume <= 1 ? raw.volume : 0.85;
    return { volume, muted: raw?.muted === true };
  } catch {
    return { volume: 0.85, muted: false };
  }
}

/** The exam volume, kept in sync across every player on the page. */
export function useExamVolume() {
  const [state, setState] = useState<VolumeState>({ volume: 0.85, muted: false });
  useEffect(() => {
    setState(read());
    const sync = () => setState(read());
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener(EVENT, sync); window.removeEventListener("storage", sync); };
  }, []);
  const update = useCallback((next: Partial<VolumeState>) => {
    const merged = { ...read(), ...next };
    try { localStorage.setItem(KEY, JSON.stringify(merged)); } catch { /* private mode */ }
    setState(merged);
    window.dispatchEvent(new Event(EVENT));
  }, []);
  /** What a player should actually use (0 when muted). */
  const effective = state.muted ? 0 : state.volume;
  return { ...state, effective, update };
}

export function VolumeControl({ className, compact = false }: { className?: string; compact?: boolean }) {
  const { volume, muted, update } = useExamVolume();
  const shown = muted ? 0 : volume;
  const pct = Math.round(shown * 100);
  const level = shown === 0 ? 0 : shown < 0.34 ? 1 : shown < 0.67 ? 2 : 3;

  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <button
        type="button"
        onClick={() => update(muted || volume === 0 ? { muted: false, volume: volume === 0 ? 0.6 : volume } : { muted: true })}
        aria-label={shown === 0 ? "Unmute" : "Mute"}
        aria-pressed={shown === 0}
        className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink-dim transition-colors hover:bg-polaris-500/[0.1] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-polaris-400/60"
      >
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" fillOpacity="0.15" />
          {level === 0 ? (
            <path d="m22 9-6 6M16 9l6 6" />
          ) : (
            <>
              <path d="M15.5 8.5a5 5 0 0 1 0 7" opacity={level >= 1 ? 1 : 0.25} />
              <path d="M18.5 6a8.5 8.5 0 0 1 0 12" opacity={level >= 2 ? 1 : 0.25} />
              {level >= 3 && <path d="M21 4a11.5 11.5 0 0 1 0 16" opacity={0.55} />}
            </>
          )}
        </svg>
      </button>
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={pct}
        onChange={(event) => {
          const next = Number(event.target.value) / 100;
          update({ volume: next, muted: next === 0 });
        }}
        aria-label="Exam audio volume"
        aria-valuetext={`${pct}%`}
        className={cn("polaris-volume h-5 cursor-pointer", compact ? "w-20" : "w-28")}
        style={{ ["--vol" as string]: `${pct}%` }}
      />
      {!compact && <span className="w-9 text-right font-mono text-[11px] tabular-nums text-ink-muted">{pct}%</span>}
    </div>
  );
}
