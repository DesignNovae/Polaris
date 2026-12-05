"use client";

/**
 * PremiumSelect - the app-wide replacement for native <select>.
 *
 *   Trigger : glass pill, hover lift, focus ring, animated chevron,
 *             "active" treatment when a real filter is applied
 *   Panel   : floating glass (blur + ring + pop shadow), fade/scale/slide
 *             entrance, hover highlight, animated check + glow on the
 *             selected row, icons / descriptions / counts / badges
 *   Search  : built-in when `searchable` (or >8 options), instant filter,
 *             polished empty state
 *   A11y    : full keyboard nav (arrows / Home / End / Enter / Escape),
 *             listbox + option roles, aria-activedescendant, outside-click
 *             and focus-loss close
 *
 * Theme-aware throughout - no white panels in dark mode.
 */

import {
  useCallback, useEffect, useId, useMemo, useRef, useState,
} from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/cn";

export type PremiumOption = {
  value: string;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  badge?: string;
  count?: number;
  disabled?: boolean;
};

type Props = {
  value: string;
  options: PremiumOption[];
  onChange: (value: string) => void;
  /** Static prefix on the trigger, e.g. "Country" → "Country: USA". */
  label?: string;
  /** Value treated as "no filter" - trigger stays quiet on it. Default "all". */
  quietValue?: string;
  searchable?: boolean;
  size?: "sm" | "md";
  /** Panel alignment relative to the trigger. */
  align?: "left" | "right";
  className?: string;
  /** Solid input-like trigger (forms) instead of the filter pill. */
  variant?: "pill" | "input";
  placeholder?: string;
  /** Accessible name when no visible <label> wraps the control. */
  ariaLabel?: string;
  /** Submits the value with a surrounding <form>, like a native select. */
  name?: string;
  /** Extra classes for the trigger (height, text size) on the input variant. */
  triggerClassName?: string;
  disabled?: boolean;
};

export function PremiumSelect({
  value, options, onChange, label, quietValue = "all", searchable,
  size = "md", align = "left", className, variant = "pill", placeholder,
  ariaLabel, name, triggerClassName, disabled,
}: Props) {
  const [open, setOpen] = useState(false);
  const [dropUp, setDropUp] = useState(false);
  const typeahead = useRef({ text: "", at: 0 });
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  const selected = options.find((o) => o.value === value) ?? null;
  const isActive = variant === "pill" && value !== quietValue;
  const showSearch = searchable ?? options.length > 8;
  const optionId = (v: string) => `${listboxId}-o${Math.max(0, options.findIndex((o) => o.value === v))}`;

  const openPanel = useCallback(() => {
    if (disabled) return;
    // Open upward when the space below the trigger can't hold the panel.
    const box = rootRef.current?.getBoundingClientRect();
    if (box) {
      const below = window.innerHeight - box.bottom;
      setDropUp(below < 300 && box.top > below);
    }
    setOpen(true);
  }, [disabled]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) =>
      o.label.toLowerCase().includes(q) || (o.description ?? "").toLowerCase().includes(q),
    );
  }, [options, query]);

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setHighlight(null);
  }, []);

  // Outside click closes.
  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) close();
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open, close]);

  // Focus search + sync highlight on open.
  useEffect(() => {
    if (!open) return;
    setHighlight(value);
    const t = setTimeout(() => (showSearch ? searchRef.current : listRef.current)?.focus({ preventScroll: true }), 30);
    return () => clearTimeout(t);
  }, [open, value, showSearch]);

  // Keep the highlighted row in view.
  useEffect(() => {
    if (!open || !highlight) return;
    listRef.current
      ?.querySelector(`[data-value="${CSS.escape(highlight)}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [open, highlight]);

  function pick(v: string) {
    const opt = options.find((o) => o.value === v);
    if (!opt || opt.disabled) return;
    onChange(v);
    close();
    rootRef.current?.querySelector<HTMLButtonElement>("button[aria-haspopup]")?.focus({ preventScroll: true });
  }

  /** Type a letter to jump to the first option starting with it, as native selects do. */
  function jumpTo(key: string) {
    const now = Date.now();
    const t = typeahead.current;
    t.text = now - t.at > 700 ? key : t.text + key;
    t.at = now;
    const match = options.find((o) => !o.disabled && o.label.toLowerCase().startsWith(t.text.toLowerCase()));
    if (!match) return;
    if (open) setHighlight(match.value);
    else onChange(match.value);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (disabled) return;
    const typing = e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && e.key !== " ";
    if (!open) {
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        openPanel();
      } else if (typing) {
        jumpTo(e.key);
      }
      return;
    }
    if (typing && !showSearch) { jumpTo(e.key); return; }
    const enabled = visible.filter((o) => !o.disabled);
    const idx = enabled.findIndex((o) => o.value === highlight);
    switch (e.key) {
      case "Escape": e.preventDefault(); close(); break;
      case "ArrowDown": e.preventDefault(); setHighlight(enabled[Math.min(idx + 1, enabled.length - 1)]?.value ?? null); break;
      case "ArrowUp": e.preventDefault(); setHighlight(enabled[Math.max(idx - 1, 0)]?.value ?? null); break;
      case "Home": e.preventDefault(); setHighlight(enabled[0]?.value ?? null); break;
      case "End": e.preventDefault(); setHighlight(enabled[enabled.length - 1]?.value ?? null); break;
      case "Enter": e.preventDefault(); if (highlight) pick(highlight); break;
      case " ": if (!showSearch) { e.preventDefault(); if (highlight) pick(highlight); } break;
      case "Tab": close(); break;
    }
  }

  const sizeCls = size === "sm" ? "h-8 text-[11.5px]" : "h-9 text-[12px]";

  return (
    <div ref={rootRef} className={cn("relative", variant === "input" && "w-full", className)} onKeyDown={onKeyDown}>
      {name && <input type="hidden" name={name} value={value} />}
      {/* ─── trigger ─── */}
      <motion.button
        type="button"
        whileHover={{ y: -1 }}
        whileTap={{ scale: 0.98 }}
        onClick={() => (open ? close() : openPanel())}
        disabled={disabled}
        aria-label={ariaLabel ? `${ariaLabel}: ${selected?.label ?? placeholder ?? ""}` : undefined}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        className={cn(
          "inline-flex items-center gap-1.5 font-medium ring-1 ring-inset transition-colors outline-none cursor-pointer select-none",
          "focus-visible:ring-2 focus-visible:ring-polaris-400",
          "disabled:cursor-not-allowed disabled:opacity-50",
          variant === "input"
            ? cn(
                "group w-full justify-between gap-2 rounded-xl border-0 bg-paper-card pl-3 pr-2 h-10 text-[12.5px] text-ink",
                "shadow-[0_1px_2px_rgba(42,32,24,0.06)] ring-polaris-500/20 hover:ring-polaris-400/50 dark:bg-white/[0.04] dark:ring-white/[0.14] dark:hover:ring-polaris-300/40",
                open && "ring-2 ring-polaris-400/70 dark:ring-polaris-300/60",
                triggerClassName,
              )
            : cn(
                "rounded-xl pl-3 pr-2.5", sizeCls,
                isActive
                  ? "bg-ink text-paper ring-ink shadow-[0_4px_14px_-6px_rgba(42,32,24,0.5)] dark:bg-polaris-400/25 dark:text-polaris-100 dark:ring-polaris-400/40"
                  : "bg-paper-card text-ink-dim ring-polaris-500/15 hover:text-ink dark:ring-white/[0.12]",
              ),
          open && variant === "pill" && !isActive && "ring-polaris-400/50 text-ink",
        )}
      >
        {selected?.icon && <span className="shrink-0 inline-flex">{selected.icon}</span>}
        <span className={cn("truncate", variant === "input" && "flex-1 text-left", variant === "input" && !selected && "text-ink-muted")}>
          {label ? `${label}: ` : ""}
          {selected ? selected.label : (placeholder ?? "Select…")}
        </span>
        {variant === "input" ? (
          <span
            aria-hidden
            className={cn(
              "grid h-6 w-6 shrink-0 place-items-center rounded-lg text-ink-muted transition-colors",
              "group-hover:bg-polaris-500/10 group-hover:text-polaris-600 dark:group-hover:text-polaris-200",
              open && "bg-polaris-500/15 text-polaris-600 dark:text-polaris-200",
            )}
          >
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"
              className={cn("transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]", open && "rotate-180")}>
              <path d="M6 9l6 6 6-6" />
            </svg>
          </span>
        ) : (
          <svg
            width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
            className={cn("shrink-0 transition-transform duration-200 opacity-60", open && "rotate-180")}
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        )}
      </motion.button>

      {/* ─── panel ─── */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: dropUp ? 8 : -8, scale: 0.96, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: dropUp ? 6 : -6, scale: 0.98, filter: "blur(2px)" }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className={cn(
              "absolute z-50 min-w-full",
              dropUp ? "bottom-full mb-1.5 origin-bottom" : "top-full mt-1.5 origin-top",
              variant === "input" ? "w-max max-w-[min(320px,calc(100vw-2rem))]" : "w-max max-w-[300px]",
              align === "right" ? "right-0" : "left-0",
            )}
          >
            <div className="rounded-2xl bg-paper-card/95 backdrop-blur-xl shadow-pop ring-1 ring-inset ring-polaris-500/15 dark:ring-white/[0.14] overflow-hidden">
              {showSearch && (
                <div className="p-2 border-b border-polaris-500/10 dark:border-white/[0.08]">
                  <label className="flex items-center gap-2 h-8 px-2.5 rounded-lg bg-paper-soft dark:bg-white/[0.05] ring-1 ring-inset ring-polaris-500/10 dark:ring-white/[0.08] focus-within:ring-polaris-400/60">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-ink-muted shrink-0">
                      <circle cx="11" cy="11" r="8" /><path d="M21 21l-4.3-4.3" />
                    </svg>
                    <input
                      ref={searchRef}
                      value={query}
                      onChange={(e) => { setQuery(e.target.value); setHighlight(null); }}
                      placeholder="Search…"
                      className="flex-1 bg-transparent text-[12px] text-ink placeholder:text-ink-muted/70 outline-none min-w-0"
                    />
                  </label>
                </div>
              )}

              <div
                ref={listRef}
                role="listbox"
                id={listboxId}
                tabIndex={-1}
                aria-label={ariaLabel ?? label}
                aria-activedescendant={highlight ? optionId(highlight) : undefined}
                className="polaris-scrollbar outline-none max-h-[280px] overflow-y-auto overscroll-contain p-1.5"
              >
                {visible.length === 0 ? (
                  <div className="px-3 py-6 text-center">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="mx-auto text-ink-muted/60 mb-1.5">
                      <circle cx="11" cy="11" r="8" /><path d="M21 21l-4.3-4.3" /><path d="M8 11h6" />
                    </svg>
                    <div className="text-[12px] font-medium text-ink">No matches</div>
                    <div className="text-[10.5px] text-ink-muted mt-0.5">Try a different search</div>
                  </div>
                ) : (
                  visible.map((o) => {
                    const isSel = o.value === value;
                    const isHi = o.value === highlight;
                    return (
                      <button
                        key={o.value}
                        type="button"
                        role="option"
                        id={optionId(o.value)}
                        tabIndex={-1}
                        data-value={o.value}
                        aria-selected={isSel}
                        disabled={o.disabled}
                        onClick={() => pick(o.value)}
                        onMouseEnter={() => setHighlight(o.value)}
                        className={cn(
                          "relative w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors",
                          o.disabled && "opacity-40 cursor-not-allowed",
                        )}
                      >
                        {/* floating highlight behind hovered/selected row */}
                        {(isHi || isSel) && !o.disabled && (
                          <motion.span
                            layoutId={`${listboxId}-hl`}
                            transition={{ duration: 0.15, ease: "easeOut" }}
                            className={cn(
                              "absolute inset-0 rounded-lg",
                              isSel
                                ? "bg-polaris-100 ring-1 ring-inset ring-polaris-400/40 dark:bg-polaris-400/15 dark:ring-polaris-400/30"
                                : "bg-paper-soft dark:bg-white/[0.06]",
                            )}
                            aria-hidden
                          />
                        )}
                        {o.icon && <span className="relative shrink-0 inline-flex">{o.icon}</span>}
                        <span className="relative min-w-0 flex-1">
                          <span className={cn("block text-[12.5px] truncate", isSel ? "font-semibold text-ink" : "font-medium text-ink-dim")}>
                            {o.label}
                          </span>
                          {o.description && (
                            <span className="block text-[10.5px] text-ink-muted truncate">{o.description}</span>
                          )}
                        </span>
                        {o.badge && (
                          <span className="relative shrink-0 text-[9px] uppercase tracking-wider font-bold rounded-full px-1.5 py-[2px] bg-paper-deep text-ink-muted dark:bg-white/[0.08]">
                            {o.badge}
                          </span>
                        )}
                        {o.count !== undefined && (
                          <span className="relative shrink-0 font-mono text-[10.5px] text-ink-muted tabular-nums">{o.count}</span>
                        )}
                        {isSel && (
                          <motion.span
                            initial={{ scale: 0.5, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                            className="relative shrink-0 text-polaris-600 dark:text-polaris-300"
                          >
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M20 6 9 17l-5-5" />
                            </svg>
                          </motion.span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Small colored dot - handy for difficulty/status option icons. */
export function OptionDot({ className }: { className?: string }) {
  return <span className={cn("h-2 w-2 rounded-full shrink-0", className)} aria-hidden />;
}
