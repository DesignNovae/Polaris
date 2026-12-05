"use client";

/**
 * Polaris's own confirm and alert, replacing window.confirm / window.alert.
 *
 *   if (!(await confirmDialog({ title: "Delete this conversation?", ... }))) return;
 *   await alertDialog({ title: "Couldn't delete", body: message });
 *
 * The browser's dialogs carry the site's address as a heading, ignore the
 * theme, and freeze the page. This one is a promise, so call sites keep the
 * same shape, and one host (mounted in the root layout) renders every request.
 *
 * Destructive confirmations start focused on Cancel: Enter on a dialog you
 * only glanced at should never delete anything. Escape and a click outside
 * cancel. Focus stays inside while open and returns where it was.
 */

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/cn";

type Tone = "danger" | "default";

type Request = {
  id: number;
  kind: "confirm" | "alert";
  title: string;
  body?: string;
  confirmLabel: string;
  cancelLabel: string;
  tone: Tone;
  resolve: (value: boolean) => void;
};

export type ConfirmOptions = {
  title: string;
  body?: string;
  /** Label of the action button, e.g. "Delete". */
  confirmLabel?: string;
  cancelLabel?: string;
  /** "danger" for anything destructive or irreversible. */
  tone?: Tone;
};

let queue: Request[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => fn());
const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
const current = () => queue[0] ?? null;

function push(req: Omit<Request, "id" | "resolve">): Promise<boolean> {
  // Without the host (e.g. a page outside the root layout) fall back to the
  // browser, so an action is never silently skipped.
  if (typeof window === "undefined" || !hostMounted) {
    if (typeof window === "undefined") return Promise.resolve(false);
    const text = [req.title, req.body].filter(Boolean).join("\n\n");
    if (req.kind === "alert") { window.alert(text); return Promise.resolve(true); }
    return Promise.resolve(window.confirm(text));
  }
  return new Promise((resolve) => {
    queue = [...queue, { ...req, id: nextId++, resolve }];
    emit();
  });
}

function settle(value: boolean) {
  const [head, ...rest] = queue;
  if (!head) return;
  queue = rest;
  head.resolve(value);
  emit();
}

export function confirmDialog(options: ConfirmOptions): Promise<boolean> {
  return push({
    kind: "confirm",
    title: options.title,
    body: options.body,
    confirmLabel: options.confirmLabel ?? "Confirm",
    cancelLabel: options.cancelLabel ?? "Cancel",
    tone: options.tone ?? "default",
  });
}

export function alertDialog(options: { title: string; body?: string; okLabel?: string }): Promise<void> {
  return push({
    kind: "alert",
    title: options.title,
    body: options.body,
    confirmLabel: options.okLabel ?? "OK",
    cancelLabel: "",
    tone: "default",
  }).then(() => undefined);
}

let hostMounted = false;

/** Mount once, in the root layout. */
export function ConfirmHost() {
  const req = useSyncExternalStore(subscribe, current, () => null);
  useEffect(() => {
    hostMounted = true;
    return () => { hostMounted = false; };
  }, []);
  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>{req && <DialogCard key={req.id} req={req} />}</AnimatePresence>,
    document.body,
  );
}

function DialogCard({ req }: { req: Request }) {
  const reduce = useReducedMotion();
  const card = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const actionRef = useRef<HTMLButtonElement>(null);
  const danger = req.tone === "danger";
  const isAlert = req.kind === "alert";

  const done = useCallback((value: boolean) => settle(value), []);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    // Safe default: Cancel for anything destructive, the action otherwise.
    (danger && !isAlert ? cancelRef.current : actionRef.current)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); done(isAlert); return; }
      if (e.key !== "Tab" || !card.current) return;
      const items = [...card.current.querySelectorAll<HTMLElement>("button")];
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      document.documentElement.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [danger, isAlert, done]);

  return (
    <motion.div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.14 } }}
      transition={{ duration: 0.18 }}
    >
      <div
        aria-hidden
        onClick={() => done(isAlert)}
        className="absolute inset-0 bg-[#0c0806]/55 backdrop-blur-[3px]"
      />
      <motion.div
        ref={card}
        role={isAlert ? "alertdialog" : "dialog"}
        aria-modal="true"
        aria-labelledby={`dlg-title-${req.id}`}
        aria-describedby={req.body ? `dlg-body-${req.id}` : undefined}
        className="relative w-full max-w-[400px] overflow-hidden rounded-2xl bg-paper-card text-ink shadow-[0_30px_70px_-20px_rgba(0,0,0,0.65)] ring-1 ring-inset ring-polaris-500/15 dark:ring-white/[0.1]"
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.97 }}
        animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
        exit={reduce ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.98, transition: { duration: 0.14 } }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      >
        {/* A thin rule in the tone of the decision, at the top edge. */}
        <div aria-hidden className={cn("h-[3px]", danger ? "bg-gradient-to-r from-rose-500/80 via-rose-400/70 to-rose-500/30" : "bg-gradient-to-r from-polaris-500/80 via-polaris-400/70 to-polaris-500/30")} />
        <div className="flex gap-4 p-5 sm:p-6">
          <span
            aria-hidden
            className={cn(
              "grid h-10 w-10 shrink-0 place-items-center rounded-xl ring-1 ring-inset",
              danger ? "bg-rose-500/12 text-rose-600 ring-rose-500/25 dark:text-rose-300" : "bg-polaris-500/12 text-polaris-600 ring-polaris-500/25 dark:text-polaris-300",
            )}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              {danger
                ? <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
                : <path d="M12 8v5M12 16.5h.01M10.3 3.9 2.6 17.3A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.7L13.7 3.9a2 2 0 0 0-3.4 0z" />}
            </svg>
          </span>
          <div className="min-w-0 pt-0.5">
            <h2 id={`dlg-title-${req.id}`} className="font-serif text-[18px] font-bold leading-snug tracking-[-0.01em] text-ink">
              {req.title}
            </h2>
            {req.body && (
              <p id={`dlg-body-${req.id}`} className="mt-1.5 text-[13.5px] leading-relaxed text-ink-dim">
                {req.body}
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t border-polaris-500/10 bg-paper-soft/60 px-5 py-3.5 dark:border-white/[0.06] dark:bg-white/[0.02] sm:px-6">
          {!isAlert && (
            <button
              ref={cancelRef}
              type="button"
              onClick={() => done(false)}
              className="h-9 rounded-full px-4 text-[13px] font-medium text-ink-dim ring-1 ring-inset ring-polaris-500/20 transition-colors hover:bg-paper-deep hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-polaris-400/70 dark:ring-white/[0.14] dark:hover:bg-white/[0.06]"
            >
              {req.cancelLabel}
            </button>
          )}
          <button
            ref={actionRef}
            type="button"
            onClick={() => done(true)}
            className={cn(
              "h-9 rounded-full px-4 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-paper-card",
              danger
                ? "bg-rose-600 text-white hover:bg-rose-700 focus-visible:ring-rose-400"
                : "bg-ink text-paper hover:bg-polaris-700 focus-visible:ring-polaris-400",
            )}
          >
            {req.confirmLabel}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
