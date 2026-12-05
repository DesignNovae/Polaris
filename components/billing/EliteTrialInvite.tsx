"use client";

/**
 * The Elite week invitation.
 *
 * Shown once to a student who can still claim the 7-day Elite trial (see
 * lib/billing/trial.ts). It is built as an object, not a banner: a dark
 * letterpress card in a closed-loop foil frame that turns with the pointer,
 * an engraved Polaris seal, and seven stars - one per day - that light in
 * order. Activating flips the card to its reverse, where the week is
 * confirmed with its real end date.
 *
 * Everything is drawn in the page (no iframe, no WebGL), so nothing can block
 * it, and `prefers-reduced-motion` drops the tilt, flip and stagger while
 * keeping every state readable.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AnimatePresence, motion, useMotionTemplate, useReducedMotion, useSpring,
} from "framer-motion";
import { cn } from "@/lib/cn";
import styles from "./elite-invite.module.css";

const EASE = [0.16, 1, 0.3, 1] as const;
const OPEN_EVENT = "polaris:openTrialInvite";
const SESSION_KEY = "polaris.trialInvite.seen";

/** Opens the invitation from anywhere (e.g. the billing page). */
export function openTrialInvite() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

const BENEFITS = [
  {
    title: "The AI Strategist, at full speed",
    body: "60 messages every 5 minutes with your admissions co-pilot.",
    icon: <path d="M21 12a8.5 8.5 0 1 1-3.4-6.8L21 4l-1.2 3.6A8.5 8.5 0 0 1 21 12zM8 11h8M8 14.5h5" />,
  },
  {
    title: "Real admitted-student case studies",
    body: "Full profiles, decisions and what made them work.",
    icon: <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5A2.5 2.5 0 0 1 4 20.5zM9 8h7M9 11.5h5" />,
  },
  {
    title: "The highest AI budgets",
    body: "Planning, Action Lab, mock exams and essays without holding back.",
    icon: <path d="M13 2 4 14h7l-1 8 9-12h-7z" />,
  },
  {
    title: "Every tool connected",
    body: "GitHub, Codeforces and the rest, with no cap.",
    icon: <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />,
  },
];

function longDate(d: Date) {
  return d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
}

export function EliteTrialInvite({ name, autoOpen, preview = false }: {
  name: string;
  autoOpen: boolean;
  /** Admin preview: opens with ?trialPreview=1, grants and saves nothing. */
  preview?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [mountedOnce, setMountedOnce] = useState(false);

  useEffect(() => {
    setMountedOnce(true);
    const show = () => setOpen(true);
    window.addEventListener(OPEN_EVENT, show);
    let timer: number | undefined;
    if (preview && new URLSearchParams(location.search).get("trialPreview") === "1") {
      timer = window.setTimeout(show, 600);
    } else if (autoOpen) {
      let seen = false;
      try { seen = sessionStorage.getItem(SESSION_KEY) === "1"; } catch { /* private mode */ }
      // Let the workspace settle first, and never stack on the notice paper.
      const wantsNotices = new URLSearchParams(location.search).get("notices") === "1";
      if (!seen && !wantsNotices) timer = window.setTimeout(show, 1400);
    }
    return () => {
      window.removeEventListener(OPEN_EVENT, show);
      if (timer) window.clearTimeout(timer);
    };
  }, [autoOpen, preview]);

  const close = useCallback(() => {
    setOpen(false);
    try { sessionStorage.setItem(SESSION_KEY, "1"); } catch { /* ignore */ }
  }, []);

  if (!mountedOnce) return null;
  return createPortal(
    <AnimatePresence>{open && <InviteDialog name={name} onClose={close} preview={preview} />}</AnimatePresence>,
    document.body,
  );
}

type Phase = "invite" | "activating" | "activated" | "error";

function InviteDialog({ name, onClose, preview }: { name: string; onClose: () => void; preview: boolean }) {
  const reduce = useReducedMotion();
  const dialog = useRef<HTMLDivElement>(null);
  const cta = useRef<HTMLButtonElement>(null);
  const [phase, setPhase] = useState<Phase>("invite");
  const [error, setError] = useState("");
  const [endsAt, setEndsAt] = useState<Date | null>(null);
  const firstName = useMemo(() => name.trim().split(/\s+/)[0] || "there", [name]);
  const previewEnd = useMemo(() => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), []);
  const flipped = phase === "activated";

  // Pointer tilt and the specular light that follows it.
  const rx = useSpring(0, { stiffness: 120, damping: 16 });
  const ry = useSpring(0, { stiffness: 120, damping: 16 });
  const lx = useSpring(50, { stiffness: 120, damping: 20 });
  const ly = useSpring(20, { stiffness: 120, damping: 20 });
  const light = useMotionTemplate`radial-gradient(600px circle at ${lx}% ${ly}%, rgba(255, 226, 188, 0.16), transparent 55%)`;

  // Modal behaviour: lock scroll, focus the action, Escape to close, keep
  // Tab inside the card.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    const focusTimer = window.setTimeout(() => cta.current?.focus({ preventScroll: true }), reduce ? 0 : 650);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); void later(); }
      if (e.key !== "Tab" || !dialog.current) return;
      const items = [...dialog.current.querySelectorAll<HTMLElement>("button:not([disabled]), a[href]")]
        .filter((el) => el.offsetParent !== null && !el.closest("[aria-hidden='true']"));
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = overflow;
      previous?.focus?.();
    };
    // later() is stable for the dialog's lifetime in practice; binding once
    // keeps the trap from re-installing on every phase change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function later() {
    if (phase === "activated") { onClose(); return; }
    onClose();
    if (preview) return;
    // "Maybe later" rests the invitation for a few days, server-side, so it
    // does not reappear on every page of every visit.
    void fetch("/api/billing/trial", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "snooze" }),
    }).catch(() => {});
  }

  async function activate() {
    if (phase === "activating") return;
    setPhase("activating");
    setError("");
    if (preview) {
      // Shows exactly what a student sees, without granting anything.
      await new Promise((r) => setTimeout(r, 700));
      setEndsAt(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
      setPhase("activated");
      return;
    }
    try {
      const res = await fetch("/api/billing/trial", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "activate" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "We couldn't start your trial. Please try again.");
      setEndsAt(new Date(data.endsAt));
      setPhase("activated");
    } catch (e) {
      setError(e instanceof Error ? e.message : "We couldn't start your trial. Please try again.");
      setPhase("error");
    }
  }

  return (
    <motion.div
      className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto p-4 sm:p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.22 } }}
      transition={{ duration: 0.35 }}
    >
      {/* Backdrop: the workspace recedes behind warm, low light. */}
      <button
        type="button"
        aria-label="Close the invitation"
        tabIndex={-1}
        onClick={() => void later()}
        className={cn("absolute inset-0 cursor-default", styles.backdrop)}
      />

      <motion.div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="elite-invite-title"
        aria-describedby="elite-invite-desc"
        className="relative my-auto w-full max-w-[900px]"
        style={{ perspective: 1800 }}
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 70, rotateX: 18, scale: 0.96 }}
        animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, rotateX: 0, scale: 1 }}
        exit={reduce ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.98, transition: { duration: 0.22 } }}
        transition={{ duration: reduce ? 0.2 : 0.9, ease: EASE }}
      >
        <motion.div
          style={reduce ? undefined : { rotateX: rx, rotateY: ry, transformStyle: "preserve-3d" }}
          onPointerMove={(e) => {
            if (reduce || e.pointerType !== "mouse") return;
            const r = e.currentTarget.getBoundingClientRect();
            const px = (e.clientX - r.left) / r.width;
            const py = (e.clientY - r.top) / r.height;
            ry.set((px - 0.5) * 7);
            rx.set((0.5 - py) * 5);
            lx.set(px * 100);
            ly.set(py * 100);
          }}
          onPointerLeave={() => { rx.set(0); ry.set(0); lx.set(50); ly.set(20); }}
        >
          {/* The card itself: front and reverse share one turning body. */}
          <motion.div
            className="relative"
            style={{ transformStyle: "preserve-3d" }}
            animate={{ rotateY: flipped && !reduce ? 180 : 0 }}
            transition={{ duration: 0.95, ease: EASE }}
          >
            {/* ───────── FRONT ───────── */}
            <div className={styles.face} aria-hidden={flipped}>
              <div className={styles.foil}>
                <div className={styles.paper}>
                  <motion.div aria-hidden className="pointer-events-none absolute inset-0 rounded-[20px]" style={{ background: light }} />
                  {!reduce && <span aria-hidden className={styles.sweep} />}

                  <button
                    type="button"
                    onClick={() => void later()}
                    aria-label="Close"
                    className="absolute right-3.5 top-3.5 z-10 grid h-9 w-9 place-items-center rounded-full text-[#e9d6c1]/70 transition-colors hover:bg-white/[0.07] hover:text-[#fff4e6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e3b088]/70"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
                  </button>

                  <div className="relative grid gap-8 p-6 sm:p-9 md:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] md:gap-10">
                    {/* Invitation copy */}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2.5 text-[#e9d6c1]">
                        <Compass className="h-7 w-7" />
                        <span className="font-serif text-[15px] font-bold tracking-tight">Polaris</span>
                        <span className="ml-1 rounded-full border border-[#e3b088]/35 bg-[#e3b088]/[0.08] px-2.5 py-0.5 text-[11px] font-medium text-[#f1c899]">
                          Reserved for you
                        </span>
                      </div>

                      <h2 id="elite-invite-title" className="mt-6 font-serif text-[30px] font-bold leading-[1.08] tracking-[-0.02em] text-[#fff4e6] sm:text-[38px]">
                        {firstName}, your Elite week is ready.
                      </h2>
                      <p id="elite-invite-desc" className="mt-3 max-w-[46ch] text-[14px] leading-relaxed text-[#e9d6c1]/80">
                        Seven days of everything Polaris can do, on us. No card, no catch: your account
                        simply returns to Free when the week ends.
                      </p>

                      <ul className="mt-6 space-y-3.5">
                        {BENEFITS.map((b, i) => (
                          <motion.li
                            key={b.title}
                            className="flex gap-3.5"
                            initial={reduce ? false : { opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.45, ease: EASE, delay: reduce ? 0 : 0.55 + i * 0.07 }}
                          >
                            <span className={styles.benefitIcon} aria-hidden>
                              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{b.icon}</svg>
                            </span>
                            <span className="min-w-0">
                              <span className="block text-[13.5px] font-semibold text-[#fff4e6]">{b.title}</span>
                              <span className="block text-[12.5px] leading-snug text-[#e9d6c1]/70">{b.body}</span>
                            </span>
                          </motion.li>
                        ))}
                      </ul>

                      <div className="mt-8 flex flex-wrap items-center gap-3">
                        <button
                          ref={cta}
                          type="button"
                          onClick={() => void activate()}
                          disabled={phase === "activating"}
                          className={cn(styles.cta, "group")}
                        >
                          <span className={styles.ctaSurface} aria-hidden />
                          <span className="relative inline-flex items-center gap-2.5">
                            {phase === "activating" ? (
                              <>
                                <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#2c1810]/30 border-t-[#2c1810]" aria-hidden />
                                Activating…
                              </>
                            ) : (
                              <>
                                Activate My Free Trial
                                <svg className="transition-transform duration-200 group-hover:translate-x-0.5" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                              </>
                            )}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void later()}
                          className="h-12 rounded-full px-4 text-[13px] font-medium text-[#e9d6c1]/75 transition-colors hover:text-[#fff4e6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e3b088]/60"
                        >
                          Maybe later
                        </button>
                      </div>
                      <AnimatePresence>
                        {phase === "error" && (
                          <motion.p
                            role="alert"
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                            className="mt-3 text-[12.5px] text-[#f3a7a0]"
                          >
                            {error}
                          </motion.p>
                        )}
                      </AnimatePresence>
                    </div>

                    {/* Seal and the seven days */}
                    <div className="relative flex min-w-0 flex-col items-center justify-center">
                      <Seal reduce={!!reduce} />
                      <SevenDays reduce={!!reduce} />
                      <p className="mt-3 text-center text-[12px] leading-snug text-[#e9d6c1]/70">
                        Start today and Elite runs until
                        <span className="block font-semibold text-[#f1c899]">{longDate(previewEnd)}</span>
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* ───────── REVERSE ───────── */}
            <div
              className={cn(styles.face, styles.back, reduce && flipped && styles.backFlat)}
              aria-hidden={!flipped}
            >
              <div className={styles.foil}>
                <div className={cn(styles.paper, "grid h-full place-items-center")}>
                  <div className="relative flex flex-col items-center px-6 py-10 text-center sm:px-12">
                    <span className={styles.doneSeal} aria-hidden>
                      <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
                    </span>
                    <h2 className="mt-6 font-serif text-[32px] font-bold leading-tight tracking-[-0.02em] text-[#fff4e6] sm:text-[40px]">
                      Elite is on, {firstName}.
                    </h2>
                    <p className="mt-3 max-w-[44ch] text-[14px] leading-relaxed text-[#e9d6c1]/80">
                      Every Elite feature is open to you until{" "}
                      <span className="font-semibold text-[#f1c899]">{endsAt ? longDate(endsAt) : longDate(previewEnd)}</span>.
                      After that your account returns to Free on its own, and nothing is charged.
                    </p>
                    <button
                      type="button"
                      tabIndex={flipped ? 0 : -1}
                      onClick={() => { onClose(); if (!preview) window.location.reload(); }}
                      className={cn(styles.cta, "group mt-8")}
                    >
                      <span className={styles.ctaSurface} aria-hidden />
                      <span className="relative inline-flex items-center gap-2.5">
                        Start exploring Elite
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}

/** An engraved Polaris medallion that turns into view and then floats. */
function Seal({ reduce }: { reduce: boolean }) {
  return (
    <motion.div
      className={styles.sealWrap}
      initial={reduce ? false : { rotateY: -110, opacity: 0, scale: 0.85 }}
      animate={{ rotateY: 0, opacity: 1, scale: 1 }}
      transition={{ duration: 1.1, ease: EASE, delay: reduce ? 0 : 0.35 }}
      aria-hidden
    >
      <div className={cn(styles.seal, !reduce && styles.sealFloat)}>
        <div className={styles.sealRim} />
        <div className={styles.sealFace}>
          <Compass className="h-[58%] w-[58%]" engraved />
        </div>
        <div className={styles.sealLabel}>ELITE · 7 DAYS</div>
      </div>
    </motion.div>
  );
}

/** Seven stars on an arc, one per day, lighting in order. */
function SevenDays({ reduce }: { reduce: boolean }) {
  const points = Array.from({ length: 7 }, (_, i) => {
    const t = i / 6;
    const x = 14 + t * 232;
    const y = 52 - Math.sin(t * Math.PI) * 34;
    return { x, y };
  });
  const path = points.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  return (
    <figure className="mt-6 w-full max-w-[300px]" aria-label="A seven-day trial">
      <svg viewBox="0 0 260 74" className="w-full overflow-visible">
        <motion.path
          d={path}
          fill="none"
          stroke="#e3b088"
          strokeOpacity="0.45"
          strokeWidth="1"
          strokeDasharray="2 4"
          initial={reduce ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.2, ease: EASE, delay: reduce ? 0 : 0.7 }}
        />
        {points.map((p, i) => (
          <g key={i}>
            <motion.circle
              cx={p.x}
              cy={p.y}
              r={i === 6 ? 9 : 7}
              fill="#e3b088"
              initial={reduce ? false : { opacity: 0, scale: 0 }}
              animate={{ opacity: i === 6 ? 0.22 : 0.14, scale: 1 }}
              transition={{ duration: 0.5, delay: reduce ? 0 : 0.8 + i * 0.12 }}
              style={{ originX: `${p.x}px`, originY: `${p.y}px` }}
            />
            <motion.path
              d={star(p.x, p.y, i === 6 ? 5.2 : 3.8)}
              fill={i === 6 ? "#fff4e6" : "#f1c899"}
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4, delay: reduce ? 0 : 0.85 + i * 0.12 }}
            />
            <text x={p.x} y={p.y + 19} textAnchor="middle" className="fill-[#e9d6c1]/60 text-[8.5px] font-semibold">
              {i + 1}
            </text>
          </g>
        ))}
      </svg>
    </figure>
  );
}

function star(cx: number, cy: number, r: number) {
  const pts: string[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI / 4) * i - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.38;
    pts.push(`${(cx + Math.cos(a) * rad).toFixed(2)} ${(cy + Math.sin(a) * rad).toFixed(2)}`);
  }
  return `M${pts.join(" L")} Z`;
}

function Compass({ className, engraved }: { className?: string; engraved?: boolean }) {
  const a = engraved ? "#3a2416" : "#f4d7bc";
  const b = engraved ? "#5a3a24" : "#c47d4e";
  return (
    <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden>
      <circle cx="16" cy="16" r="14" stroke={a} strokeWidth="1.4" opacity={engraved ? 0.55 : 0.45} />
      <circle cx="16" cy="16" r="11" stroke={b} strokeWidth="0.75" opacity="0.5" />
      <polygon points="16,3.5 18.6,14 16,12.4 13.4,14" fill={a} />
      <polygon points="16,28.5 18.6,18 16,19.6 13.4,18" fill={b} opacity="0.7" />
      <polygon points="28.5,16 18,13.4 19.6,16 18,18.6" fill={b} opacity="0.7" />
      <polygon points="3.5,16 14,13.4 12.4,16 14,18.6" fill={b} opacity="0.7" />
      <circle cx="16" cy="16" r="2" fill={a} />
    </svg>
  );
}
