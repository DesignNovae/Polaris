"use client";

/**
 * The AI practice result screen and the saved-attempts history.
 *
 * PracticeResult turns a graded set into something a student can act on:
 * the score and what it means, accuracy per skill (weakest first, with a
 * one-click drill), an answer map of every question, a first-half /
 * second-half read on stamina, the coaching note, and a filterable review.
 *
 * PracticeHistory lists every saved attempt (objective sets and IELTS
 * writing) so any result can be reopened later.
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import type { PracticeReviewItem, PublicPracticeQuestion } from "@/lib/action-lab/types";
import { MarkdownMessage } from "@/components/app/MarkdownMessage";
import { cn } from "@/lib/cn";

type Lang = "en" | "bn";
const EASE = [0.16, 1, 0.3, 1] as const;

function Text({ text, className }: { text: string; className?: string }) {
  return <MarkdownMessage text={text} theme="light" className={cn("[&>p]:m-0", className)} />;
}

function band(pct: number, bn: boolean): { label: string; tone: string } {
  if (pct >= 80) return { label: bn ? "দারুণ" : "Strong", tone: "text-aurora-600 dark:text-aurora-300" };
  if (pct >= 60) return { label: bn ? "ভালো ভিত্তি" : "Solid", tone: "text-polaris-600 dark:text-polaris-300" };
  if (pct >= 40) return { label: bn ? "গড়ে উঠছে" : "Building", tone: "text-nova-600 dark:text-nova-300" };
  return { label: bn ? "ভিত্তি গড়ুন" : "Foundation", tone: "text-signal-rose" };
}

function ScoreDial({ pct, score, total }: { pct: number; score: number; total: number }) {
  const reduce = useReducedMotion();
  const size = 148;
  const stroke = 11;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <defs>
          <linearGradient id="score-dial" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#e9b27a" />
            <stop offset="1" stopColor="#8b5e3c" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-ink/10 dark:stroke-white/10" />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke="url(#score-dial)" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c - (pct / 100) * c }}
          transition={{ duration: reduce ? 0 : 1.1, ease: EASE }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-serif text-[34px] font-bold leading-none tabular-nums text-ink">{pct}<span className="text-[18px]">%</span></span>
        <span className="mt-1 text-[11.5px] tabular-nums text-ink-muted">{score} / {total}</span>
      </div>
    </div>
  );
}

function Stat({ value, label, tone }: { value: ReactNode; label: string; tone: string }) {
  return (
    <div className="min-w-0">
      <div className={cn("font-serif text-[22px] font-bold leading-none tabular-nums", tone)}>{value}</div>
      <div className="mt-1 text-[10.5px] font-medium uppercase tracking-[0.12em] text-ink-muted">{label}</div>
    </div>
  );
}

export function PracticeResult({
  lang, exam, section, difficulty, title, createdAt, questions, review, feedback, traceLabel,
  coachingBusy, canCoach, onCoach, onRetry, onNew, onDrillSkill, busy, error,
}: {
  lang: Lang;
  exam: string;
  section: string;
  difficulty: string;
  title?: string;
  createdAt?: string;
  questions: PublicPracticeQuestion[];
  review: PracticeReviewItem[];
  feedback: string;
  traceLabel?: ReactNode;
  coachingBusy: boolean;
  canCoach: boolean;
  onCoach: () => void;
  onRetry: () => void;
  onNew: () => void;
  onDrillSkill: (skill: string) => void;
  busy: boolean;
  error?: string;
}) {
  const bn = lang === "bn";
  const reduce = useReducedMotion();
  const byId = useMemo(() => new Map(review.map((item) => [item.id, item])), [review]);
  const total = questions.length;
  const correct = questions.filter((q) => byId.get(q.id)?.correct).length;
  const blank = questions.filter((q) => byId.get(q.id)?.selectedAnswer === undefined).length;
  const wrong = total - correct - blank;
  const pct = total ? Math.round((correct / total) * 100) : 0;
  const verdict = band(pct, bn);

  const skills = useMemo(() => {
    const map = new Map<string, { skill: string; correct: number; total: number }>();
    for (const q of questions) {
      const key = q.skill || (bn ? "অন্যান্য" : "Other");
      const row = map.get(key) ?? { skill: key, correct: 0, total: 0 };
      row.total += 1;
      if (byId.get(q.id)?.correct) row.correct += 1;
      map.set(key, row);
    }
    return [...map.values()].sort((a, b) => a.correct / a.total - b.correct / b.total || b.total - a.total);
  }, [questions, byId, bn]);
  const weakest = skills.find((row) => row.correct < row.total);

  const half = Math.ceil(total / 2);
  const firstHalf = questions.slice(0, half).filter((q) => byId.get(q.id)?.correct).length;
  const secondHalf = questions.slice(half).filter((q) => byId.get(q.id)?.correct).length;
  const firstPct = half ? Math.round((firstHalf / half) * 100) : 0;
  const secondPct = total - half ? Math.round((secondHalf / (total - half)) * 100) : 0;
  const stamina = secondPct + 12 < firstPct
    ? (bn ? "দ্বিতীয়ার্ধে নির্ভুলতা কমেছে - সময় ও মনোযোগ ধরে রাখার অনুশীলন করুন।" : "Accuracy dropped in the second half - practise holding focus for the full set.")
    : firstPct + 12 < secondPct
      ? (bn ? "শুরুতে ধীরে উঠেছেন - প্রথম কয়েকটি প্রশ্নে আরও মনোযোগ দিন।" : "You warmed up slowly - give the first questions more care.")
      : (bn ? "পুরো সেট জুড়ে নির্ভুলতা স্থির ছিল।" : "Accuracy held steady across the whole set.");

  const [filter, setFilter] = useState<"all" | "missed" | "correct">(correct === total ? "all" : "missed");
  const [allSkills, setAllSkills] = useState(false);
  const shownSkills = allSkills ? skills : skills.slice(0, 6);
  const [openId, setOpenId] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const visible = questions
    .map((q, i) => ({ q, i, r: byId.get(q.id) }))
    .filter(({ r }) => filter === "all" || (filter === "correct" ? r?.correct : !r?.correct));

  const jumpTo = (id: string) => {
    setFilter("all");
    setOpenId(id);
    requestAnimationFrame(() => {
      listRef.current?.querySelector<HTMLElement>(`[data-q="${id}"]`)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    });
  };

  useEffect(() => { setFilter(correct === total ? "all" : "missed"); }, [correct, total]);

  const card = "rounded-2xl border border-ink-faint/15 bg-paper-card p-5 dark:border-white/[0.09]";

  return (
    <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.2fr)]">
      {/* ─── Left: verdict + actions ─── */}
      <div className="min-w-0 space-y-4">
        <section className={cn(card, "relative overflow-hidden")}>
          <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-56 w-56 rounded-full bg-polaris-500/15 blur-3xl" />
          <div className="relative flex items-center gap-5">
            <ScoreDial pct={pct} score={correct} total={total} />
            <div className="min-w-0">
              <div className={cn("text-[12px] font-semibold uppercase tracking-[0.14em]", verdict.tone)}>{verdict.label}</div>
              <h2 className="mt-1 font-serif text-[24px] font-bold leading-tight text-ink">{bn ? "অনুশীলনের ফলাফল" : "Practice result"}</h2>
              <p className="mt-1.5 text-[12px] text-ink-muted">{exam} · {bn ? section : section} · {difficulty}</p>
              {title && <p className="mt-0.5 line-clamp-2 text-[11.5px] text-ink-dim">{title}</p>}
              {createdAt && <p className="mt-0.5 text-[11px] text-ink-muted">{new Date(createdAt).toLocaleString(bn ? "bn-BD" : "en-GB", { dateStyle: "medium", timeStyle: "short" })}</p>}
            </div>
          </div>
          <div className="relative mt-5 grid grid-cols-3 gap-3 border-t border-ink-faint/10 pt-4 dark:border-white/[0.07]">
            <Stat value={correct} label={bn ? "সঠিক" : "Correct"} tone="text-aurora-600 dark:text-aurora-300" />
            <Stat value={wrong} label={bn ? "ভুল" : "Wrong"} tone="text-signal-rose" />
            <Stat value={blank} label={bn ? "ফাঁকা" : "Blank"} tone="text-ink-dim" />
          </div>
          <div className="relative mt-5 grid gap-2">
            {weakest && (
              <button
                type="button"
                onClick={() => onDrillSkill(weakest.skill)}
                disabled={busy}
                className="group inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#a8744b] to-polaris-700 px-4 text-[13px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_8px_18px_-10px_rgba(139,94,60,0.9)] transition hover:brightness-110 disabled:opacity-60"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="0.8" fill="currentColor" /></svg>
                <span className="truncate">{busy ? (bn ? "তৈরি হচ্ছে…" : "Generating…") : (bn ? `দুর্বল দক্ষতা অনুশীলন: ${weakest.skill}` : `Drill weakest skill: ${weakest.skill}`)}</span>
              </button>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={onRetry} className="h-10 rounded-xl border border-ink-faint/20 text-[12.5px] font-semibold text-ink transition hover:border-polaris-500/40 hover:bg-polaris-500/[0.06] dark:border-white/[0.12]">{bn ? "আবার চেষ্টা" : "Retry this set"}</button>
              <button type="button" onClick={onNew} disabled={busy} className="h-10 rounded-xl border border-ink-faint/20 text-[12.5px] font-semibold text-ink transition hover:border-polaris-500/40 hover:bg-polaris-500/[0.06] disabled:opacity-60 dark:border-white/[0.12]">{bn ? "নতুন সেট" : "New set"}</button>
            </div>
          </div>
          {error && <p role="alert" className="relative mt-3 text-[11px] text-signal-rose">{error}</p>}
        </section>

        {/* Skills, weakest first */}
        <section className={card}>
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-[13.5px] font-semibold text-ink">{bn ? "দক্ষতা অনুযায়ী নির্ভুলতা" : "Accuracy by skill"}</h3>
            <span className="text-[11px] text-ink-muted">{bn ? "দুর্বলতম আগে" : "Weakest first"}</span>
          </div>
          <ul className="mt-4 space-y-3.5">
            {shownSkills.map((row, i) => {
              const share = row.correct / row.total;
              return (
                <li key={row.skill}>
                  <div className="flex items-center justify-between gap-3 text-[12px]">
                    <span className="min-w-0 truncate font-medium text-ink">{row.skill}</span>
                    <span className="shrink-0 tabular-nums text-ink-muted">{row.correct}/{row.total}</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-ink/[0.08] dark:bg-white/[0.08]">
                    <motion.div
                      className={cn("h-full rounded-full", share >= 0.7 ? "bg-aurora-500" : share >= 0.4 ? "bg-polaris-500" : "bg-signal-rose")}
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.max(share * 100, share > 0 ? 4 : 0)}%` }}
                      transition={{ duration: reduce ? 0 : 0.8, ease: EASE, delay: reduce ? 0 : 0.1 + i * 0.05 }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
          {skills.length > 6 && (
            <button type="button" onClick={() => setAllSkills((v) => !v)} className="mt-3 text-[11.5px] font-semibold text-polaris-600 hover:text-polaris-700 dark:text-polaris-300">
              {allSkills ? (bn ? "কম দেখান" : "Show fewer") : (bn ? `সব ${skills.length}টি দক্ষতা দেখুন` : `Show all ${skills.length} skills`)}
            </button>
          )}
          <div className="mt-5 rounded-xl bg-polaris-500/[0.06] p-3.5 dark:bg-white/[0.04]">
            <div className="flex items-center justify-between text-[11.5px]">
              <span className="text-ink-dim">{bn ? "প্রথমার্ধ" : "First half"} <b className="tabular-nums text-ink">{firstPct}%</b></span>
              <span className="text-ink-dim">{bn ? "দ্বিতীয়ার্ধ" : "Second half"} <b className="tabular-nums text-ink">{secondPct}%</b></span>
            </div>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-ink-dim">{stamina}</p>
          </div>
        </section>
      </div>

      {/* ─── Right: map, coaching, review ─── */}
      <div className="min-w-0 space-y-4">
        <section className={card}>
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-[13.5px] font-semibold text-ink">{bn ? "উত্তরের মানচিত্র" : "Answer map"}</h3>
            <div className="flex items-center gap-3 text-[10.5px] text-ink-muted">
              <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-aurora-500" />{bn ? "সঠিক" : "Correct"}</span>
              <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-signal-rose" />{bn ? "ভুল" : "Wrong"}</span>
              <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-ink/20 dark:bg-white/25" />{bn ? "ফাঁকা" : "Blank"}</span>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(34px,1fr))] gap-1.5">
            {questions.map((q, i) => {
              const r = byId.get(q.id);
              const state = r?.correct ? "ok" : r?.selectedAnswer === undefined ? "blank" : "bad";
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => jumpTo(q.id)}
                  title={`${bn ? "প্রশ্ন" : "Question"} ${i + 1} · ${q.skill}`}
                  className={cn(
                    "h-[34px] rounded-lg text-[11.5px] font-semibold tabular-nums transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-polaris-400/60",
                    state === "ok" && "bg-aurora-500/15 text-aurora-700 ring-1 ring-inset ring-aurora-500/30 dark:text-aurora-200",
                    state === "bad" && "bg-signal-rose/12 text-signal-rose ring-1 ring-inset ring-signal-rose/30",
                    state === "blank" && "bg-ink/[0.05] text-ink-muted ring-1 ring-inset ring-ink/10 dark:bg-white/[0.05] dark:ring-white/10",
                  )}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
        </section>

        <section className={card}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-[13.5px] font-semibold text-ink">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" className="text-polaris-500" aria-hidden><path d="M12 2l1.8 8.2L22 12l-8.2 1.8L12 22l-1.8-8.2L2 12l8.2-1.8z" /></svg>
              {bn ? "কোচের পরামর্শ" : "Coach's read"}
            </h3>
            {traceLabel}
          </div>
          {coachingBusy
            ? <p className="mt-3 text-[12.5px] text-ink-dim">{bn ? "Polaris AI আপনার ভুলের ধরন বিশ্লেষণ করছে…" : "Polaris AI is diagnosing your answer pattern…"}</p>
            : <MarkdownMessage className="mt-3 min-w-0 break-words text-[12.5px] [overflow-wrap:anywhere]" text={feedback} theme="light" />}
          {canCoach && (
            <button type="button" disabled={coachingBusy} onClick={onCoach} className="mt-4 inline-flex h-9 items-center gap-2 rounded-full border border-polaris-500/30 px-4 text-[12px] font-semibold text-polaris-700 transition hover:bg-polaris-500/[0.08] disabled:opacity-60 dark:text-polaris-200">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M12 2l1.8 8.2L22 12l-8.2 1.8L12 22l-1.8-8.2L2 12l8.2-1.8z" /></svg>
              {bn ? "বিস্তারিত Polaris AI কোচিং নিন" : "Get detailed Polaris AI coaching"}
            </button>
          )}
        </section>

        <section className={card}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-[13.5px] font-semibold text-ink">{bn ? "প্রশ্ন পর্যালোচনা" : "Question review"}</h3>
            <div role="tablist" className="inline-flex rounded-full bg-ink/[0.05] p-0.5 dark:bg-white/[0.06]">
              {([["missed", bn ? `ভুল ও ফাঁকা (${total - correct})` : `Missed (${total - correct})`], ["correct", bn ? `সঠিক (${correct})` : `Correct (${correct})`], ["all", bn ? "সব" : "All"]] as const).map(([id, label]) => (
                <button key={id} type="button" role="tab" aria-selected={filter === id} onClick={() => setFilter(id)} className={cn("h-7 rounded-full px-3 text-[11px] font-semibold transition", filter === id ? "bg-ink text-paper" : "text-ink-dim hover:text-ink")}>{label}</button>
              ))}
            </div>
          </div>
          <div ref={listRef} className="mt-4 space-y-2">
            {visible.length === 0 && <p className="py-6 text-center text-[12px] text-ink-muted">{bn ? "এখানে কিছু নেই।" : "Nothing here."}</p>}
            {visible.map(({ q, i, r }) => {
              const open = openId === q.id;
              const ok = Boolean(r?.correct);
              const isBlank = r?.selectedAnswer === undefined;
              return (
                <div key={q.id} data-q={q.id} className={cn("overflow-hidden rounded-xl border transition-colors", open ? "border-polaris-500/30 bg-polaris-500/[0.04]" : "border-ink-faint/15 dark:border-white/[0.08]")}>
                  <button type="button" onClick={() => setOpenId(open ? null : q.id)} aria-expanded={open} className="flex w-full items-center gap-3 px-3.5 py-3 text-left">
                    <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-full", ok ? "bg-aurora-500 text-white" : isBlank ? "bg-ink/15 text-ink-dim dark:bg-white/15" : "bg-signal-rose text-white")}>
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{ok ? <path d="m5 12 5 5 9-10" /> : isBlank ? <path d="M6 12h12" /> : <path d="M6 6l12 12M18 6 6 18" />}</svg>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[12.5px] font-semibold text-ink">{bn ? "প্রশ্ন" : "Question"} {i + 1}</span>
                      <span className="block truncate text-[11px] text-ink-muted">{q.skill}</span>
                    </span>
                    <svg className={cn("shrink-0 text-ink-muted transition-transform", open && "rotate-180")} width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="m6 9 6 6 6-6" /></svg>
                  </button>
                  {open && r && (
                    <div className="space-y-3 border-t border-ink-faint/10 px-3.5 pb-4 pt-3 dark:border-white/[0.06]">
                      <Text text={q.prompt} className="text-[13px] font-medium leading-relaxed text-ink" />
                      <div className="grid gap-1.5">
                        {q.options.map((option, oi) => {
                          const isAnswer = oi === r.correctAnswer;
                          const isPicked = oi === r.selectedAnswer;
                          return (
                            <div key={oi} className={cn("flex items-start gap-2.5 rounded-lg px-3 py-2 text-[12px]", isAnswer ? "bg-aurora-500/12 ring-1 ring-inset ring-aurora-500/30" : isPicked ? "bg-signal-rose/10 ring-1 ring-inset ring-signal-rose/30" : "bg-ink/[0.03] dark:bg-white/[0.03]")}>
                              <span className={cn("mt-px font-semibold", isAnswer ? "text-aurora-700 dark:text-aurora-200" : isPicked ? "text-signal-rose" : "text-ink-muted")}>{String.fromCharCode(65 + oi)}</span>
                              <Text text={option} className="min-w-0 flex-1 text-[12px] text-ink" />
                              {isAnswer && <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-aurora-700 dark:text-aurora-200">{bn ? "সঠিক" : "Answer"}</span>}
                              {isPicked && !isAnswer && <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-signal-rose">{bn ? "আপনার" : "Yours"}</span>}
                            </div>
                          );
                        })}
                      </div>
                      {r.explanation && <Text text={r.explanation} className="text-[12px] leading-relaxed text-ink-dim" />}
                      {q.section === "Listening" && q.passage && (
                        <details className="text-[11.5px] text-ink-muted">
                          <summary className="cursor-pointer font-semibold text-ink-dim">{bn ? "ট্রান্সক্রিপ্ট" : "Transcript"}</summary>
                          <Text text={q.passage} className="mt-1.5 text-[11.5px] text-ink-muted" />
                        </details>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}

/* ─── history ─── */

type ObjectiveAttempt = {
  id: string; generationId: string; exam: string; section: string; difficulty: string;
  title: string; score: number; total: number; createdAt: string;
};
type WritingAttempt = {
  id: string; title: string; difficulty: string; wordCount: number; minimumWords: number; hasFeedback: boolean; submittedAt: string;
};
export type PracticeHistoryOpen = { kind: "objective"; id: string } | { kind: "writing"; id: string };

export function PracticeHistory({ lang, onOpen, refreshKey }: { lang: Lang; onOpen: (target: PracticeHistoryOpen) => void; refreshKey?: number }) {
  const bn = lang === "bn";
  const [data, setData] = useState<{ objective: ObjectiveAttempt[]; writing: WritingAttempt[] } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/api/exams/practice/attempts", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d) => { if (alive) { setData(d); setFailed(false); } })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [refreshKey]);

  const rows = useMemo(() => {
    if (!data) return [];
    return [
      ...data.objective.map((a) => ({ key: `o-${a.id}`, at: a.createdAt, open: { kind: "objective" as const, id: a.id }, title: `${a.exam} ${a.section}`, sub: `${a.difficulty} · ${a.title}`, pct: a.total ? Math.round((a.score / a.total) * 100) : 0, figure: `${a.score}/${a.total}` })),
      ...data.writing.map((w) => ({ key: `w-${w.id}`, at: w.submittedAt, open: { kind: "writing" as const, id: w.id }, title: "IELTS Writing", sub: `${w.difficulty} · ${w.title}`, pct: Math.min(100, Math.round((w.wordCount / Math.max(1, w.minimumWords)) * 100)), figure: `${w.wordCount}w` })),
    ].sort((a, b) => b.at.localeCompare(a.at));
  }, [data]);

  if (failed) return null; // signed-out demo: nothing saved to show
  return (
    <section className="rounded-2xl border border-ink-faint/15 bg-paper-card p-5 dark:border-white/[0.09]">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-[13.5px] font-semibold text-ink">{bn ? "আপনার প্রচেষ্টাগুলো" : "Your attempts"}</h3>
        {rows.length > 0 && <span className="text-[11px] tabular-nums text-ink-muted">{rows.length} {bn ? "টি সংরক্ষিত" : "saved"}</span>}
      </div>
      {!data ? (
        <div className="mt-4 space-y-2" aria-busy="true">
          {[0, 1, 2].map((i) => <div key={i} className="h-12 animate-pulse rounded-xl bg-ink/[0.05] dark:bg-white/[0.05]" />)}
        </div>
      ) : rows.length === 0 ? (
        <p className="mt-3 text-[12px] leading-relaxed text-ink-muted">{bn ? "এখনও কোনো ফলাফল নেই। একটি সেট শেষ করলে এখানে সংরক্ষিত থাকবে।" : "No results yet. Finish a set and it is saved here to reopen any time."}</p>
      ) : (
        <ul className="polaris-scrollbar mt-3 max-h-[340px] space-y-1.5 overflow-y-auto pr-1">
          {rows.map((row) => (
            <li key={row.key}>
              <button type="button" onClick={() => onOpen(row.open)} className="group flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-polaris-500/[0.07]">
                <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[11px] font-bold tabular-nums", row.open.kind === "writing" ? "bg-nova-500/12 text-nova-700 dark:text-nova-200" : row.pct >= 70 ? "bg-aurora-500/12 text-aurora-700 dark:text-aurora-200" : row.pct >= 40 ? "bg-polaris-500/12 text-polaris-700 dark:text-polaris-200" : "bg-signal-rose/12 text-signal-rose")}>
                  {row.open.kind === "writing" ? "W" : `${row.pct}%`}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-[12.5px] font-semibold text-ink">{row.title}</span>
                    <span className="shrink-0 text-[11px] tabular-nums text-ink-muted">{row.figure}</span>
                  </span>
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-[11px] text-ink-muted">{row.sub}</span>
                    <span className="shrink-0 text-[10.5px] text-ink-muted">{new Date(row.at).toLocaleDateString(bn ? "bn-BD" : "en-GB", { day: "numeric", month: "short" })}</span>
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
