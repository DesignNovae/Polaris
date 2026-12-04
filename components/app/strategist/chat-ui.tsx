"use client";

/**
 * Shared Strategist chat building blocks, used by the full /strategist page
 * and the right-rail side chat so both read as one product.
 *
 * Direction: one calm conversation column. The student's turns sit in soft
 * pills; Polaris answers as plain, readable text marked by the compass. Every
 * secondary control (mode, speed, model) lives behind one tune button inside
 * the composer, and sources collapse to a single quiet toggle.
 *
 * `tone` picks the surface: "page" follows the light/dark theme tokens, "rail"
 * sits on the side chat's always-dark brown glass.
 */

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { MarkdownMessage, type CitationSource } from "../MarkdownMessage";

export type ChatTone = "page" | "rail";
export type ChatSource = { label: string; uri: string; kind?: string };
export type ChatModeOption<M extends string> = { id: M; label: string; desc?: string };

/* ── Compass mark ─────────────────────────────────────────────────────── */

/** The Polaris compass, drawn small enough to mark an answer. */
export function PolarisGlyph({ size = 22, tone = "page", className }: { size?: number; tone?: ChatTone; className?: string }) {
  const stroke = tone === "rail" ? "#F4D7BC" : "currentColor";
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full",
        tone === "rail" ? "bg-white/[0.07] ring-1 ring-inset ring-white/[0.12]" : "bg-polaris-500/10 text-polaris-700 ring-1 ring-inset ring-polaris-500/20 dark:text-polaris-200",
        className,
      )}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 32 32" width={size * 0.72} height={size * 0.72} fill="none">
        <circle cx="16" cy="16" r="13" stroke={stroke} strokeWidth="1.6" opacity="0.45" />
        <polygon points="16,3.5 19,14.5 16,12.8 13,14.5" fill={stroke} />
        <polygon points="16,28.5 19,17.5 16,19.2 13,17.5" fill={stroke} opacity="0.5" />
        <polygon points="28.5,16 17.5,13 19.2,16 17.5,19" fill={stroke} opacity="0.5" />
        <polygon points="3.5,16 14.5,13 12.8,16 14.5,19" fill={stroke} opacity="0.5" />
        <circle cx="16" cy="16" r="2" fill={stroke} />
      </svg>
    </span>
  );
}

/* ── One turn ─────────────────────────────────────────────────────────── */

export function ChatTurn({
  role, text, sources = [], tone, streaming = false, children,
}: {
  role: "user" | "agent";
  text: string;
  sources?: ChatSource[];
  tone: ChatTone;
  /** The reply is still arriving: hide the actions until it settles. */
  streaming?: boolean;
  /** Extra content under an answer (e.g. a comparison table). */
  children?: ReactNode;
}) {
  const rail = tone === "rail";
  if (role === "user") {
    return (
      <div className="flex justify-end animate-fadeUp">
        <div
          className={cn(
            "max-w-[85%] whitespace-pre-wrap break-words rounded-[20px] px-4 py-2.5 leading-relaxed",
            rail
              ? "bg-white/[0.09] text-[13.5px] text-paper"
              : "bg-polaris-500/[0.09] text-[15px] text-ink dark:bg-white/[0.07]",
          )}
        >
          {text}
        </div>
      </div>
    );
  }

  // The empty placeholder while a reply is on its way: the thinking row
  // already shows the compass, so drawing it here doubled it.
  if (!text && !children) return null;

  const citations: CitationSource[] = sources.map((s) => ({
    label: s.label,
    uri: s.uri,
    kind: (s.kind as CitationSource["kind"]) ?? "kb",
  }));

  return (
    <div className={cn("group flex items-start animate-fadeUp", rail ? "gap-2.5" : "gap-3.5")}>
      <PolarisGlyph size={rail ? 22 : 26} tone={tone} className="mt-0.5" />
      <div className="min-w-0 flex-1">
        {text && (
          <MarkdownMessage
            text={text}
            sources={citations}
            theme={rail ? "dark" : "light"}
            className={rail ? "text-[13.5px] leading-[1.7]" : "text-[15px] leading-[1.75]"}
          />
        )}
        {children}
        {text && !streaming && (
          <div className={cn("mt-2 flex flex-wrap items-center gap-1", rail ? "-ml-1.5" : "-ml-2")}>
            <CopyButton text={text} tone={tone} />
            {sources.length > 0 && <SourcesToggle sources={sources} tone={tone} />}
          </div>
        )}
      </div>
    </div>
  );
}

function CopyButton({ text, tone }: { text: string; tone: ChatTone }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(t);
  }, [copied]);
  return (
    <button
      type="button"
      onClick={() => { void navigator.clipboard?.writeText(text).then(() => setCopied(true)).catch(() => {}); }}
      aria-label={copied ? "Copied" : "Copy answer"}
      title={copied ? "Copied" : "Copy"}
      className={actionCls(tone)}
    >
      {copied ? (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 6 9 17l-5-5" /></svg>
      ) : (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="9" y="9" width="11" height="11" rx="2.5" /><path d="M5 15V6a2 2 0 0 1 2-2h9" /></svg>
      )}
    </button>
  );
}

function actionCls(tone: ChatTone) {
  return cn(
    "inline-flex h-7 items-center gap-1.5 rounded-lg px-1.5 text-[12px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2",
    tone === "rail"
      ? "text-paper/55 hover:bg-white/[0.08] hover:text-paper focus-visible:ring-polaris-300/60"
      : "text-ink-muted hover:bg-polaris-500/[0.08] hover:text-ink focus-visible:ring-polaris-400/50",
  );
}

/** "4 sources" - collapsed by default; the citations stay inline in the text. */
export function SourcesToggle({ sources, tone }: { sources: ChatSource[]; tone: ChatTone }) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const rail = tone === "rail";
  return (
    <div className="contents">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((v) => !v)}
        className={actionCls(tone)}
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 5h11a4 4 0 0 1 4 4v10" /><path d="M4 5v14h11" /></svg>
        {sources.length} source{sources.length === 1 ? "" : "s"}
        <svg className={cn("transition-transform duration-200", open && "rotate-180")} width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {open && (
        <ol id={listId} className={cn("mt-1 w-full space-y-0.5 border-l pl-3", rail ? "border-white/[0.12]" : "border-polaris-500/20")}>
          {sources.map((s, i) => {
            const linked = /^https?:/.test(s.uri);
            const body = (
              <>
                <span className={cn("w-4 shrink-0 font-mono text-[11px] tabular-nums", rail ? "text-paper/40" : "text-ink-muted")}>{i + 1}</span>
                <span className="truncate">{s.label}</span>
                {linked && <span aria-hidden className="shrink-0 opacity-60">↗</span>}
              </>
            );
            const cls = cn(
              "flex items-center gap-2 rounded-md py-1 text-[12.5px]",
              rail ? "text-paper/75" : "text-ink-dim",
              linked && (rail ? "hover:text-paper" : "hover:text-polaris-700 dark:hover:text-polaris-200"),
            );
            return (
              <li key={`${s.label}-${i}`}>
                {linked ? (
                  <a href={s.uri} target="_blank" rel="noopener noreferrer" className={cls} title={s.uri}>{body}</a>
                ) : (
                  <span className={cls}>{body}</span>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

/* ── Thinking ─────────────────────────────────────────────────────────── */

export function ThinkingRow({ label, tone }: { label: string; tone: ChatTone }) {
  const rail = tone === "rail";
  return (
    <div role="status" aria-live="polite" className={cn("flex items-center", rail ? "gap-2.5" : "gap-3.5")}>
      <PolarisGlyph size={rail ? 22 : 26} tone={tone} />
      <span className="flex items-center gap-1" aria-hidden>
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className={cn("h-1.5 w-1.5 rounded-full animate-pulse", rail ? "bg-polaris-200/70" : "bg-polaris-500/60")}
            style={{ animationDelay: `${i * 160}ms`, animationDuration: "1.1s" }}
          />
        ))}
      </span>
      <span className={cn("text-[13px]", rail ? "text-paper/60" : "text-ink-muted")}>{label}</span>
    </div>
  );
}

/* ── Composer ─────────────────────────────────────────────────────────── */

export function ChatComposer<M extends string>({
  value, onChange, onSend, onStop, streaming, placeholder, tone,
  modes, mode, setMode, defaultMode, settings, footnote, autoFocus = false,
}: {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onStop?: () => void;
  streaming: boolean;
  placeholder: string;
  tone: ChatTone;
  modes: ChatModeOption<M>[];
  mode: M;
  setMode: (mode: M) => void;
  /** The mode that needs no chip in the input bar. */
  defaultMode: M;
  /** Extra controls in the tune menu (speed and model). */
  settings?: ReactNode;
  footnote?: ReactNode;
  autoFocus?: boolean;
}) {
  const rail = tone === "rail";
  const area = useRef<HTMLTextAreaElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const canSend = value.trim().length > 0 && !streaming;
  const activeMode = modes.find((m) => m.id === mode);

  // Grow with the text, up to a ceiling, then scroll. An empty box keeps its
  // natural one-line height: measuring before layout gave the placeholder a
  // zero width, and it wrapped into a four-line box on phones.
  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    if (!value) { el.style.height = ""; return; }
    el.style.height = "0px";
    el.style.height = `${Math.min(el.scrollHeight, rail ? 160 : 220)}px`;
  }, [value, rail]);

  useEffect(() => { if (autoFocus) area.current?.focus(); }, [autoFocus]);

  return (
    <div className="w-full">
      <div
        className={cn(
          "relative rounded-[26px] border transition-[border-color,box-shadow] duration-200",
          rail
            ? "border-white/[0.12] bg-white/[0.06] focus-within:border-polaris-300/50"
            : "border-polaris-500/15 bg-paper-card shadow-[0_10px_30px_-18px_rgba(44,24,16,0.35)] focus-within:border-polaris-500/40 dark:border-white/[0.12] dark:shadow-[0_10px_30px_-16px_rgba(0,0,0,0.6)]",
        )}
      >
        <textarea
          ref={area}
          value={value}
          rows={1}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              if (canSend) onSend();
            }
          }}
          placeholder={placeholder}
          aria-label={placeholder}
          // Inline so no global :focus-visible rule can draw a box inside the
          // composer; the composer's own border shows focus.
          style={{ outline: "none", boxShadow: "none", borderRadius: 0 }}
          className={cn(
            // The composer box shows focus; the textarea itself draws no ring.
            "block w-full resize-none bg-transparent outline-none focus:outline-none focus-visible:outline-none focus:ring-0 focus-visible:ring-0",
            rail
              ? "px-4 pt-3 text-[13.5px] text-paper placeholder:text-paper/40"
              : "px-5 pt-4 text-[15px] text-ink placeholder:text-ink-muted",
          )}
        />
        <div className={cn("flex items-center gap-1.5", rail ? "px-2 pb-2 pt-1" : "px-3 pb-3 pt-2")}>
          <TuneMenu
            open={menuOpen}
            setOpen={setMenuOpen}
            tone={tone}
            modes={modes}
            mode={mode}
            setMode={(m) => { setMode(m); setMenuOpen(false); area.current?.focus(); }}
            settings={settings}
          />
          {activeMode && mode !== defaultMode && (
            <button
              type="button"
              onClick={() => setMode(defaultMode)}
              title="Back to General"
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium transition-colors",
                rail
                  ? "bg-polaris-400/15 text-polaris-100 hover:bg-polaris-400/25"
                  : "bg-polaris-500/10 text-polaris-700 hover:bg-polaris-500/15 dark:text-polaris-200",
              )}
            >
              {activeMode.label}
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          )}
          <div className="ml-auto">
            {streaming && onStop ? (
              <button
                type="button"
                onClick={onStop}
                aria-label="Stop answering"
                className={cn(
                  "inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors",
                  rail ? "bg-paper text-ink hover:bg-paper-soft" : "bg-ink text-paper hover:bg-polaris-700",
                )}
              >
                <span className="h-3 w-3 rounded-[3px] bg-current" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onSend}
                disabled={!canSend}
                aria-label="Send"
                className={cn(
                  "inline-flex h-9 w-9 items-center justify-center rounded-full transition-[background-color,transform] duration-150 active:scale-95",
                  canSend
                    ? "bg-polaris-600 text-white hover:bg-polaris-700"
                    : rail ? "bg-white/[0.08] text-paper/35" : "bg-ink/[0.07] text-ink-muted dark:bg-white/[0.08]",
                )}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 19V5M5 12l7-7 7 7" /></svg>
              </button>
            )}
          </div>
        </div>
      </div>
      {footnote && (
        <p className={cn("mt-2 px-2 text-center text-[11.5px] leading-snug", rail ? "text-paper/40" : "text-ink-muted")}>{footnote}</p>
      )}
    </div>
  );
}

function TuneMenu<M extends string>({
  open, setOpen, tone, modes, mode, setMode, settings,
}: {
  open: boolean;
  setOpen: (open: boolean) => void;
  tone: ChatTone;
  modes: ChatModeOption<M>[];
  mode: M;
  setMode: (mode: M) => void;
  settings?: ReactNode;
}) {
  const rail = tone === "rail";
  const root = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open, setOpen]);

  return (
    // No positioning here: the menu anchors to the composer box (relative),
    // so it opens above the whole input instead of over the text.
    <div ref={root}>
      <button
        type="button"
        aria-label="Chat settings"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen(!open)}
        className={cn(
          "inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2",
          rail
            ? cn("text-paper/65 hover:bg-white/[0.08] hover:text-paper focus-visible:ring-polaris-300/60", open && "bg-white/[0.1] text-paper")
            : cn("text-ink-dim hover:bg-polaris-500/[0.08] hover:text-ink focus-visible:ring-polaris-400/50", open && "bg-polaris-500/10 text-ink"),
        )}
      >
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
          <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
          <circle cx="16" cy="7" r="2" />
          <circle cx="10" cy="17" r="2" />
        </svg>
      </button>
      {open && (
        <div
          id={menuId}
          role="dialog"
          aria-label="Chat settings"
          className={cn(
            "absolute bottom-[calc(100%+10px)] left-0 z-40 w-[min(380px,calc(100vw-40px))] origin-bottom-left rounded-2xl p-2",
            rail
              ? "border border-white/[0.12] bg-[#241a14] text-paper shadow-[0_18px_40px_-12px_rgba(0,0,0,0.7)]"
              : "border border-polaris-500/15 bg-paper-card text-ink shadow-[0_18px_40px_-14px_rgba(44,24,16,0.35)] dark:border-white/[0.12]",
          )}
        >
          <div className={cn("px-2.5 pb-1 pt-1.5 text-[11.5px] font-semibold", rail ? "text-paper/55" : "text-ink-muted")}>Mode</div>
          <div role="radiogroup" aria-label="Mode" className="grid gap-0.5">
            {modes.map((m) => {
              const active = m.id === mode;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setMode(m.id)}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors",
                    rail ? "hover:bg-white/[0.07]" : "hover:bg-polaris-500/[0.07]",
                    active && (rail ? "bg-white/[0.07]" : "bg-polaris-500/[0.07]"),
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13.5px] font-medium">{m.label}</span>
                    {m.desc && <span className={cn("block text-[12px]", rail ? "text-paper/50" : "text-ink-muted")}>{m.desc}</span>}
                  </span>
                  {active && (
                    <svg className={rail ? "text-polaris-200" : "text-polaris-600 dark:text-polaris-200"} width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 6 9 17l-5-5" /></svg>
                  )}
                </button>
              );
            })}
          </div>
          {settings && (
            <div className={cn("mt-1.5 border-t px-1 pb-1 pt-2.5", rail ? "border-white/[0.08]" : "border-polaris-500/10")}>
              <div className={cn("px-1.5 pb-2 text-[11.5px] font-semibold", rail ? "text-paper/55" : "text-ink-muted")}>Speed</div>
              {settings}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ── Speed ────────────────────────────────────────────────────────────── */

export type ChatSpeed = "fast" | "balanced" | "advanced" | "reasoning";

const SPEEDS: Array<{ id: ChatSpeed; label: string; hint: string }> = [
  { id: "fast", label: "Fast", hint: "Short, quick answers" },
  { id: "balanced", label: "Balanced", hint: "The default" },
  { id: "reasoning", label: "Deep", hint: "Thinks longer" },
];

/** Fast / Balanced / Deep, full width so every label reads in one line. */
export function SpeedPicker({ value, onChange, tone }: { value: ChatSpeed; onChange: (speed: ChatSpeed) => void; tone: ChatTone }) {
  const rail = tone === "rail";
  const current = value === "advanced" ? "reasoning" : value;
  const hint = SPEEDS.find((s) => s.id === current)?.hint;
  return (
    <div className="px-1">
      <div
        role="radiogroup"
        aria-label="Speed"
        className={cn("grid grid-cols-3 gap-1 rounded-xl p-1", rail ? "bg-white/[0.06]" : "bg-polaris-500/[0.07] dark:bg-white/[0.06]")}
      >
        {SPEEDS.map((s) => {
          const active = current === s.id;
          return (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(s.id)}
              className={cn(
                "rounded-lg py-1.5 text-[13px] font-medium transition-colors",
                active
                  ? "bg-polaris-600 text-white shadow-[0_1px_2px_rgba(44,24,16,0.25)]"
                  : rail ? "text-paper/65 hover:text-paper" : "text-ink-dim hover:text-ink",
              )}
            >
              {s.label}
            </button>
          );
        })}
      </div>
      <p className={cn("mt-2 px-0.5 text-[12px] leading-snug", rail ? "text-paper/50" : "text-ink-muted")}>
        {hint}. Answers come from Gemma 4, with free backup models when it is busy.
      </p>
    </div>
  );
}
