"use client";

/**
 * Affordability planner.
 *
 * Answers the question that actually decides a Bangladeshi family's university
 * list - "can we pay for this?" - in taka, and names the shortfall rather than
 * leaving it implied.
 *
 * Every figure is labelled with its basis. Living costs carry their official
 * source and link to it; tuition is marked as an estimate wherever it appears.
 * A planner that blurs the two would be worse than no planner, because a family
 * would plan around it.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  motion, AnimatePresence, useReducedMotion, useSpring, useTransform,
  useMotionTemplate, type MotionValue,
} from "framer-motion";
import { cn } from "@/lib/cn";
import { Card, SectionTitle } from "./ui";
import { formatBdt, assessAffordability } from "@/lib/affordability/model";
import { rankScholarshipList, type DegreeLevel, type RawScholarship } from "@/lib/affordability/scholarship-rank";

type Tier = "elite" | "top10" | "top50" | "top100" | "top200" | "regional";

type CostLine = {
  label: string; bdt: number; basis: "official" | "estimate";
  note: string; sourceName?: string; sourceUrl?: string;
};

type Assessment = {
  country: string;
  supported: boolean;
  lines: CostLine[];
  tuitionRangeBdt: [number, number] | null;
  grossAnnualBdt: number;
  aidAnnualBdt: number;
  netAnnualBdt: number;
  budgetAnnualBdt: number;
  gapAnnualBdt: number;
  totalNetBdt: number;
  totalGapBdt: number;
  verdict: "comfortable" | "tight" | "gap";
  fxAsOf: string;
};

type Scholarship = {
  id: string; name: string; host: string; value: string; eligibility: string;
  summary: string; coverage: "full" | "substantial" | "partial" | "unknown";
  gapImpact: string; bangladeshEligible: boolean; officialUrl?: string;
  typicalWindow?: string; difficulty?: string;
};

const TIERS: { id: Tier; label: string }[] = [
  { id: "elite", label: "Elite" },
  { id: "top10", label: "Top 10" },
  { id: "top50", label: "Top 50" },
  { id: "top100", label: "Top 100" },
  { id: "top200", label: "Top 200" },
  { id: "regional", label: "Regional" },
];

const VERDICT = {
  comfortable: { label: "Within budget", tone: "aurora", copy: "Your stated budget covers the modelled cost." },
  tight: { label: "Tight", tone: "polaris", copy: "Within about 15% of your budget - workable, but with no room for a bad year." },
  gap: { label: "Funding gap", tone: "rose", copy: "The modelled cost exceeds your budget. Close it before this school goes on the list." },
} as const;

export function AffordabilityClient({
  countries, defaultCountry, defaultTier = "top50", demoScholarshipPool, demoDegree,
}: {
  countries: string[];
  defaultCountry: string;
  defaultTier?: Tier;
  /**
   * Demo mode. The cost model and the award ranking are both pure, so the demo
   * runs them in the browser on the real scholarship dataset instead of
   * calling the authenticated API.
   */
  demoScholarshipPool?: RawScholarship[];
  demoDegree?: DegreeLevel;
}) {
  const [country, setCountry] = useState(defaultCountry);
  const [tier, setTier] = useState<Tier>(defaultTier);
  const [budgetLakh, setBudgetLakh] = useState(15);
  const [aidPct, setAidPct] = useState(0);
  const [years, setYears] = useState(4);

  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [scholarships, setScholarships] = useState<Scholarship[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const annualBudgetBdt = useMemo(() => Math.round(budgetLakh * 100_000), [budgetLakh]);

  const run = useCallback(async () => {
    if (demoScholarshipPool) {
      const next = assessAffordability({
        country, tier, annualBudgetBdt, aidRatio: aidPct / 100, years,
      }) as Assessment;
      setAssessment(next);
      setScholarships(next.supported ? rankScholarshipList(demoScholarshipPool, country, next.gapAnnualBdt, demoDegree) : []);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/affordability", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          country, tier, annualBudgetBdt, aidRatio: aidPct / 100, years,
        }),
      });
      if (!res.ok) throw new Error("Could not run the assessment");
      const d = await res.json();
      setAssessment(d.assessment);
      setScholarships(d.scholarships ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }, [country, tier, annualBudgetBdt, aidPct, years, demoScholarshipPool, demoDegree]);

  // Debounced so dragging a slider doesn't fire a request per pixel.
  useEffect(() => {
    const id = window.setTimeout(run, 260);
    return () => window.clearTimeout(id);
  }, [run]);


  const v = assessment ? VERDICT[assessment.verdict] : null;
  const costLakh = assessment?.supported ? assessment.netAnnualBdt / 100_000 : null;

  return (
    <div className="aff-root mx-auto max-w-5xl px-5 py-8 sm:px-8">
      <SectionTitle
        eyebrow="Money"
        title="Can you actually afford it?"
        sub="Living costs come from official visa and maintenance requirements. Tuition is a published-range estimate and is labelled as one."
      />

      <div className="aff-grid mt-8">
        {/* ── Inputs ── stays in view while the result column scrolls */}
        <Card className="aff-inputs p-5">
          <Field label="Country">
            <Segmented
              name="country"
              options={countries.map((c) => ({ id: c, label: c }))}
              value={country}
              onChange={setCountry}
              accent="copper"
            />
          </Field>

          <Field label="University tier">
            <Segmented name="tier" options={TIERS} value={tier} onChange={(id) => setTier(id as Tier)} accent="ink" />
          </Field>

          <Field label="Family budget per year" value={formatBdt(annualBudgetBdt)}>
            <Range
              min={1} max={80} step={1}
              value={budgetLakh}
              onChange={setBudgetLakh}
              label="Annual family budget in lakh taka"
              valueText={formatBdt(annualBudgetBdt)}
              tone={assessment?.verdict === "gap" ? "rose" : "aurora"}
              marker={costLakh !== null && costLakh <= 80 ? {
                at: Math.max(1, costLakh),
                label: `Cost ${formatBdt(assessment!.netAnnualBdt)}`,
                onPick: () => setBudgetLakh(Math.min(80, Math.max(1, Math.ceil(costLakh)))),
              } : undefined}
            />
            <div className="mt-1.5 flex justify-between text-[10.5px] tabular-nums text-ink-dim">
              <span>৳1L</span><span>৳80L</span>
            </div>
          </Field>

          <Field label="Expected aid" value={`${aidPct}% of tuition`}>
            <Range
              min={0} max={100} step={5}
              value={aidPct}
              onChange={setAidPct}
              label="Expected aid as a percentage of tuition"
              valueText={`${aidPct}%`}
              tone="aurora"
            />
            <p className="mt-1.5 text-[11px] leading-snug text-ink-dim">
              Applied to tuition only. Maintenance requirements are rarely waived.
            </p>
          </Field>

          <Field label="Programme length" value={`${years} ${years === 1 ? "year" : "years"}`}>
            <Range
              min={1} max={6} step={1}
              value={years}
              onChange={setYears}
              label="Programme length in years"
              valueText={`${years} years`}
              tone="copper"
              ticks={6}
            />
          </Field>

          {error && (
            <p role="alert" className="mt-3 text-[12px] text-rose-600 dark:text-rose-300">
              {error}.{" "}
              <button type="button" onClick={run} className="font-semibold underline underline-offset-2">Try again</button>
            </p>
          )}
        </Card>

        {/* ── Result ── */}
        <div className="min-w-0 space-y-5">
          {assessment && !assessment.supported && (
            <Card className="p-6">
              <p className="text-[14px] text-ink-dim">
                No sourced cost benchmark for {assessment.country} yet, so there is
                nothing honest to show. Pick another country.
              </p>
            </Card>
          )}

          {assessment?.supported && v && (
            <>
              <VerdictCard assessment={assessment} years={years} busy={busy} />
              <Breakdown assessment={assessment} />
              <Programme assessment={assessment} years={years} />

              {scholarships.length > 0 && (
                <Card className="p-6">
                  <h3 className="font-serif text-[17px] font-bold text-ink">
                    {assessment.gapAnnualBdt > 0
                      ? "Awards that would close the gap"
                      : "Awards worth applying for anyway"}
                  </h3>
                  <motion.ul
                    key={`${country}-${tier}`}
                    className="mt-4 space-y-3"
                    initial="hidden"
                    animate="show"
                    variants={{ show: { transition: { staggerChildren: 0.06 } } }}
                  >
                    {scholarships.map((s) => <Award key={s.id} s={s} />)}
                  </motion.ul>
                </Card>
              )}
            </>
          )}

          {!assessment && <ResultSkeleton />}
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────── result pieces ─────────────────────────── */

const EASE = [0.16, 1, 0.3, 1] as const;

const TONE = {
  comfortable: { chip: "bg-aurora-500/14 text-aurora-700 ring-aurora-500/30 dark:text-aurora-200", glow: "rgba(91,140,109,0.20)" },
  tight: { chip: "bg-polaris-500/14 text-polaris-700 ring-polaris-500/30 dark:text-polaris-200", glow: "rgba(201,132,77,0.22)" },
  gap: { chip: "bg-rose-500/14 text-rose-700 ring-rose-500/30 dark:text-rose-200", glow: "rgba(184,84,106,0.22)" },
} as const;

/** Taka that counts to its new value instead of jumping. */
function Money({ value, className }: { value: number; className?: string }) {
  const reduce = useReducedMotion();
  const mv = useSpring(0, { stiffness: 110, damping: 22, mass: 0.7 });
  useEffect(() => {
    if (reduce) mv.jump(value);
    else mv.set(value);
  }, [value, reduce, mv]);
  const text = useTransform(mv, (n) => formatBdt(n));
  return (
    <>
      <motion.span aria-hidden className={className}>{text}</motion.span>
      <span className="sr-only">{formatBdt(value)}</span>
    </>
  );
}

function VerdictCard({ assessment, years, busy }: { assessment: Assessment; years: number; busy: boolean }) {
  const v = VERDICT[assessment.verdict];
  const tone = TONE[assessment.verdict];
  const reduce = useReducedMotion();
  const rx = useSpring(0, { stiffness: 140, damping: 18 });
  const ry = useSpring(0, { stiffness: 140, damping: 18 });
  const mx = useSpring(50, { stiffness: 140, damping: 20 });
  const my = useSpring(30, { stiffness: 140, damping: 20 });
  const sheen = useMotionTemplate`radial-gradient(520px circle at ${mx}% ${my}%, ${tone.glow}, transparent 60%)`;

  const scale = Math.max(assessment.budgetAnnualBdt, assessment.netAnnualBdt, 1) * 1.12;
  const budgetPct = (assessment.budgetAnnualBdt / scale) * 100;
  const costPct = (assessment.netAnnualBdt / scale) * 100;

  return (
    <motion.div
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 1400 }}
      onPointerMove={(e) => {
        if (reduce || e.pointerType !== "mouse") return;
        const r = e.currentTarget.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        ry.set((px - 0.5) * 5);
        rx.set((0.5 - py) * 4);
        mx.set(px * 100);
        my.set(py * 100);
      }}
      onPointerLeave={() => { rx.set(0); ry.set(0); mx.set(50); my.set(30); }}
      className="aff-hero-wrap relative"
    >
      <Card className="relative overflow-hidden p-6">
        <motion.div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: sheen }} />
        {busy && (
          <motion.div
            aria-hidden
            className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-polaris-400 to-transparent"
            initial={{ x: "-100%" }}
            animate={{ x: "100%" }}
            transition={{ duration: 0.9, repeat: Infinity, ease: "linear" }}
          />
        )}

        <div className="aff-hero relative">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-[12px] font-medium text-ink-dim">Net cost per year</span>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={assessment.verdict}
                  initial={{ opacity: 0, y: 6, filter: "blur(4px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: -6, filter: "blur(4px)" }}
                  transition={{ duration: 0.28, ease: EASE }}
                  className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold ring-1 ring-inset", tone.chip)}
                >
                  <VerdictIcon verdict={assessment.verdict} />
                  {v.label}
                </motion.span>
              </AnimatePresence>
            </div>
            <div className="mt-2 font-serif text-[44px] font-bold leading-none tracking-[-0.02em] text-ink tabular-nums sm:text-[52px]">
              <Money value={assessment.netAnnualBdt} />
            </div>
            <div className="mt-2 text-[13px] text-ink-dim">
              <Money value={assessment.totalNetBdt} className="font-semibold text-ink tabular-nums" /> across {years} {years === 1 ? "year" : "years"}
            </div>
            <p className="mt-4 max-w-md text-[13.5px] leading-relaxed text-ink-dim">{v.copy}</p>
          </div>

          <BalanceScale budget={assessment.budgetAnnualBdt} cost={assessment.netAnnualBdt} verdict={assessment.verdict} />
        </div>

        {/* Budget against cost on one ruler: the gap is the stretch between them. */}
        <div className="relative mt-6">
          <div className="relative h-3 rounded-full bg-ink/[0.07] dark:bg-white/[0.07]">
            <motion.div
              className={cn("absolute inset-y-0 left-0 rounded-full", assessment.verdict === "gap" ? "bg-aurora-500/55" : "bg-aurora-500")}
              initial={false}
              animate={{ width: `${budgetPct}%` }}
              transition={{ duration: reduce ? 0 : 0.6, ease: EASE }}
            />
            {assessment.gapAnnualBdt > 0 && (
              <motion.div
                className="absolute inset-y-0 rounded-r-full bg-rose-500/70"
                initial={false}
                animate={{ left: `${budgetPct}%`, width: `${Math.max(0, costPct - budgetPct)}%` }}
                transition={{ duration: reduce ? 0 : 0.6, ease: EASE }}
              />
            )}
            <motion.div
              className="absolute -top-1.5 h-6 w-[3px] -translate-x-1/2 rounded-full bg-ink shadow-[0_2px_6px_rgba(0,0,0,0.35)] dark:bg-paper"
              initial={false}
              animate={{ left: `${costPct}%` }}
              transition={{ type: "spring", stiffness: 160, damping: 20 }}
              aria-hidden
            />
          </div>
          <div className="mt-2.5 flex flex-wrap justify-between gap-2 text-[11.5px]">
            <span className="inline-flex items-center gap-1.5 text-ink-dim">
              <span className="h-2 w-2 rounded-full bg-aurora-500" /> Your budget <b className="font-semibold text-ink tabular-nums">{formatBdt(assessment.budgetAnnualBdt)}</b>
            </span>
            <span className="inline-flex items-center gap-1.5 text-ink-dim">
              <span className="h-2.5 w-[3px] rounded-full bg-ink dark:bg-paper" /> Cost <b className="font-semibold text-ink tabular-nums">{formatBdt(assessment.netAnnualBdt)}</b>
            </span>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {assessment.gapAnnualBdt > 0 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.35, ease: EASE }}
              className="relative overflow-hidden"
            >
              <div className="mt-5 flex flex-wrap items-end justify-between gap-3 rounded-xl bg-rose-500/[0.08] p-4 ring-1 ring-inset ring-rose-500/25">
                <div>
                  <div className="text-[12px] font-semibold text-rose-700 dark:text-rose-300">Funding gap</div>
                  <div className="mt-1 font-serif text-[28px] font-bold leading-none text-ink tabular-nums">
                    <Money value={assessment.gapAnnualBdt} />
                    <span className="ml-1.5 font-sans text-[13px] font-normal text-ink-dim">per year</span>
                  </div>
                </div>
                <p className="max-w-xs text-[12.5px] leading-relaxed text-ink-dim">
                  {formatBdt(assessment.totalGapBdt)} over the full programme. The
                  awards below are ranked by how much of it they would close.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>
    </motion.div>
  );
}

function VerdictIcon({ verdict }: { verdict: Assessment["verdict"] }) {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {verdict === "comfortable" && <path d="m5 12 5 5 9-10" />}
      {verdict === "tight" && <path d="M12 7v6M12 17h.01" />}
      {verdict === "gap" && <path d="M7 7l10 10M17 7 7 17" />}
    </svg>
  );
}

/**
 * The page's one authored moment: a balance with the family's budget on one
 * pan and the year's cost on the other. It tips toward whichever is heavier
 * and settles on a spring, so dragging a slider is felt, not just read.
 */
function BalanceScale({ budget, cost, verdict }: { budget: number; cost: number; verdict: Assessment["verdict"] }) {
  const reduce = useReducedMotion();
  const heavier = Math.max(budget, cost, 1);
  const tilt = ((cost - budget) / heavier) * 15; // degrees; + = cost side down
  const angle = useSpring(0, { stiffness: 70, damping: 9, mass: 1.1 });
  useEffect(() => {
    if (reduce) angle.jump(tilt);
    else angle.set(tilt);
  }, [tilt, reduce, angle]);

  const L = 78;
  const rad = (a: number) => (a * Math.PI) / 180;
  const leftX = useTransform(angle, (a) => -L * Math.cos(rad(a)));
  const leftY = useTransform(angle, (a) => -L * Math.sin(rad(a)));
  const rightX = useTransform(angle, (a) => L * Math.cos(rad(a)));
  const rightY = useTransform(angle, (a) => L * Math.sin(rad(a)));

  const coins = (n: number) => Math.max(1, Math.min(9, Math.round((n / heavier) * 9)));
  const costFill = verdict === "gap" ? "#B8546A" : "#c9844d";

  return (
    <figure className="mx-auto w-full max-w-[240px]" aria-label={`Balance: budget ${formatBdt(budget)} against cost ${formatBdt(cost)}`}>
      <div style={{ perspective: 700 }}>
        <svg viewBox="0 0 220 168" className="block w-full overflow-visible" style={{ transform: "rotateX(14deg)", transformOrigin: "50% 100%" }} aria-hidden>
          <defs>
            <linearGradient id="aff-post" x1="0" x2="1">
              <stop offset="0" stopColor="#6d4a30" />
              <stop offset="0.5" stopColor="#d9a274" />
              <stop offset="1" stopColor="#6d4a30" />
            </linearGradient>
            <linearGradient id="aff-beam" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#f1c899" />
              <stop offset="1" stopColor="#8b5e3c" />
            </linearGradient>
            <radialGradient id="aff-floor">
              <stop offset="0" stopColor="#000" stopOpacity="0.35" />
              <stop offset="1" stopColor="#000" stopOpacity="0" />
            </radialGradient>
          </defs>
          <ellipse cx="110" cy="158" rx="78" ry="8" fill="url(#aff-floor)" />
          <path d="M92 156 L128 156 L121 146 L99 146 Z" fill="url(#aff-post)" />
          <rect x="107" y="34" width="6" height="114" rx="3" fill="url(#aff-post)" />

          <g transform="translate(110 38)">
            <Pan x={leftX} y={leftY} count={coins(budget)} fill="#5B8C6D" rim="#8FB89A" />
            <Pan x={rightX} y={rightY} count={coins(cost)} fill={costFill} rim="#f1c899" />
            <motion.g style={{ rotate: angle }}>
              <rect x={-L - 4} y="-3" width={2 * L + 8} height="6" rx="3" fill="url(#aff-beam)" />
              <circle cx={-L} cy="0" r="3.2" fill="#f1c899" />
              <circle cx={L} cy="0" r="3.2" fill="#f1c899" />
            </motion.g>
            <circle r="6.5" fill="#f1c899" stroke="#8b5e3c" strokeWidth="2" />
          </g>
        </svg>
      </div>
      <figcaption className="mt-1 grid grid-cols-2 text-center text-[11px] leading-tight text-ink-dim">
        <span><span className="block font-semibold text-aurora-700 dark:text-aurora-200">Budget</span>{formatBdt(budget)}</span>
        <span><span className={cn("block font-semibold", verdict === "gap" ? "text-rose-700 dark:text-rose-300" : "text-polaris-700 dark:text-polaris-300")}>Cost</span>{formatBdt(cost)}</span>
      </figcaption>
    </figure>
  );
}

function Pan({ x, y, count, fill, rim }: { x: MotionValue<number>; y: MotionValue<number>; count: number; fill: string; rim: string }) {
  return (
    <motion.g style={{ x, y }}>
      <path d="M0 0 L-24 40 M0 0 L24 40" stroke="#b98a62" strokeWidth="1.2" />
      <ellipse cx="0" cy="41" rx="27" ry="5" fill="#8b5e3c" />
      <ellipse cx="0" cy="39.5" rx="27" ry="4.2" fill="#d9a274" />
      <AnimatePresence initial={false}>
        {Array.from({ length: count }, (_, i) => (
          <motion.g
            key={i}
            initial={{ opacity: 0, y: -14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25, delay: i * 0.02, ease: EASE }}
          >
            <rect x="-14" y={33 - i * 3.6} width="28" height="3.6" fill={fill} />
            <ellipse cx="0" cy={33 - i * 3.6} rx="14" ry="3" fill={rim} opacity="0.92" />
          </motion.g>
        ))}
      </AnimatePresence>
    </motion.g>
  );
}

const SEGMENT_COLORS = ["#c9844d", "#e8c49c", "#8b5e3c", "#a07b5f"];

function Breakdown({ assessment }: { assessment: Assessment }) {
  const reduce = useReducedMotion();
  const gross = Math.max(1, assessment.grossAnnualBdt);
  const aidShare = Math.min(1, assessment.aidAnnualBdt / gross);

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-serif text-[17px] font-bold text-ink">Where the money goes</h3>
        <span className="text-[12px] text-ink-dim">Gross <b className="font-semibold text-ink tabular-nums">{formatBdt(assessment.grossAnnualBdt)}</b> a year</span>
      </div>

      {/* One bar, split by what each line costs; aid is carved out of tuition. */}
      <div className="relative mt-4 flex h-4 overflow-hidden rounded-full bg-ink/[0.06] dark:bg-white/[0.06]">
        {assessment.lines.map((line, i) => (
          <motion.div
            key={line.label}
            className="h-full"
            style={{ backgroundColor: SEGMENT_COLORS[i % SEGMENT_COLORS.length] }}
            initial={false}
            animate={{ width: `${(line.bdt / gross) * 100}%` }}
            transition={{ duration: reduce ? 0 : 0.6, ease: EASE }}
            title={`${line.label}: ${formatBdt(line.bdt)}`}
          />
        ))}
        {aidShare > 0 && (
          <motion.div
            className="absolute inset-y-0 left-0 bg-aurora-500/90"
            initial={false}
            animate={{ width: `${aidShare * 100}%` }}
            transition={{ duration: reduce ? 0 : 0.6, ease: EASE }}
            title={`Expected aid: ${formatBdt(assessment.aidAnnualBdt)}`}
          />
        )}
      </div>

      <ul className="mt-5 space-y-3">
        {assessment.lines.map((line, i) => (
          <li key={line.label} className="border-b border-polaris-500/10 pb-3 last:border-0 last:pb-0">
            <div className="flex items-baseline justify-between gap-3">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: SEGMENT_COLORS[i % SEGMENT_COLORS.length] }} />
                <span className="text-[14px] font-semibold text-ink">{line.label}</span>
                <span
                  className={cn(
                    "rounded px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.1em]",
                    line.basis === "official"
                      ? "bg-aurora-500/12 text-aurora-700 dark:text-aurora-200"
                      : "bg-ink/[0.06] text-ink-dim dark:bg-white/[0.08]",
                  )}
                >
                  {line.basis}
                </span>
                <span className="text-[11.5px] tabular-nums text-ink-dim">{Math.round((line.bdt / gross) * 100)}%</span>
              </div>
              <Money value={line.bdt} className="shrink-0 font-serif text-[16px] font-bold text-ink tabular-nums" />
            </div>
            <p className="mt-1 pl-[18px] text-[12px] leading-relaxed text-ink-dim">{line.note}</p>
            {line.sourceUrl && (
              <a
                href={line.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ml-[18px] mt-1 inline-flex items-center gap-1 text-[11.5px] font-medium text-polaris-700 underline-offset-2 hover:underline dark:text-polaris-300"
              >
                {line.sourceName}
                <ExternalIcon />
              </a>
            )}
          </li>
        ))}
        {assessment.aidAnnualBdt > 0 && (
          <li className="flex items-baseline justify-between gap-3 pt-1">
            <span className="flex items-center gap-2 text-[14px] font-semibold text-aurora-700 dark:text-aurora-200">
              <span className="h-2.5 w-2.5 rounded-[3px] bg-aurora-500" /> Expected aid
            </span>
            <span className="font-serif text-[16px] font-bold text-aurora-700 tabular-nums dark:text-aurora-200">
              -{formatBdt(assessment.aidAnnualBdt)}
            </span>
          </li>
        )}
      </ul>
      <p className="mt-4 text-[11px] leading-relaxed text-ink-dim">
        Converted at rates reviewed {assessment.fxAsOf}. Tuition ranges from{" "}
        {assessment.tuitionRangeBdt
          ? `${formatBdt(assessment.tuitionRangeBdt[0])} to ${formatBdt(assessment.tuitionRangeBdt[1])}`
          : "n/a"}{" "}
        for this tier - confirm against the university&apos;s own fee page.
      </p>
    </Card>
  );
}

/** The programme year by year: what has been paid by the end of each year, against what the budget has put aside. */
function Programme({ assessment, years }: { assessment: Assessment; years: number }) {
  const reduce = useReducedMotion();
  const top = Math.max(assessment.totalNetBdt, assessment.budgetAnnualBdt * years, 1);
  const short = assessment.gapAnnualBdt > 0;
  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-serif text-[17px] font-bold text-ink">Year by year</h3>
        <span className="text-[12px] text-ink-dim">Paid so far against what your budget has put aside</span>
      </div>
      <div className="mt-7 flex h-40 items-end gap-2 sm:gap-3">
        <AnimatePresence initial={false} mode="popLayout">
          {Array.from({ length: years }, (_, i) => {
            const spent = assessment.netAnnualBdt * (i + 1);
            const saved = assessment.budgetAnnualBdt * (i + 1);
            return (
              <motion.div
                key={i}
                layout={!reduce}
                initial={{ opacity: 0, scaleY: 0.2 }}
                animate={{ opacity: 1, scaleY: 1 }}
                exit={{ opacity: 0, scaleY: 0.2 }}
                transition={{ duration: 0.35, ease: EASE }}
                style={{ originY: 1 }}
                className="relative flex h-full min-w-0 flex-1 flex-col items-center justify-end"
              >
                <div className="relative w-full flex-1">
                  {/* Paid by the end of this year. */}
                  <motion.div
                    className={cn(
                      "absolute inset-x-1 bottom-0 rounded-t-md shadow-[0_6px_14px_-6px_rgba(0,0,0,0.45)]",
                      short ? "bg-gradient-to-t from-rose-700 to-rose-400" : "bg-gradient-to-t from-polaris-700 to-polaris-400",
                    )}
                    initial={false}
                    animate={{ height: `${Math.max(3, (spent / top) * 100)}%` }}
                    transition={{ duration: reduce ? 0 : 0.5, ease: EASE, delay: reduce ? 0 : i * 0.04 }}
                  />
                  {/* Budget put aside by then, drawn in front of the bar so it
                      stays readable however small it is next to the cost. */}
                  <motion.div
                    className="absolute inset-x-0 z-10 border-t-2 border-dashed border-aurora-300 drop-shadow-[0_1px_1px_rgba(0,0,0,0.6)]"
                    initial={false}
                    animate={{ bottom: `${Math.min(100, (saved / top) * 100)}%` }}
                    transition={{ duration: reduce ? 0 : 0.5, ease: EASE }}
                  />
                  {/* What is still missing by this year. */}
                  {spent > saved && (
                    <motion.div
                      className="absolute inset-x-0 z-10 pb-1 text-center text-[10.5px] font-semibold tabular-nums text-rose-700 dark:text-rose-300"
                      initial={false}
                      animate={{ bottom: `${Math.max(3, (spent / top) * 100)}%` }}
                      transition={{ duration: reduce ? 0 : 0.5, ease: EASE }}
                      style={{ translateY: "-100%" }}
                    >
                      -{formatBdt(spent - saved)}
                    </motion.div>
                  )}
                </div>
                <div className="mt-2 text-center leading-tight">
                  <div className="text-[11px] font-semibold text-ink">Year {i + 1}</div>
                  <div className="text-[10.5px] tabular-nums text-ink-dim">{formatBdt(spent)}</div>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-[11.5px] text-ink-dim">
        <span className="inline-flex items-center gap-1.5"><span className={cn("h-2.5 w-2.5 rounded-[3px]", short ? "bg-rose-500" : "bg-polaris-500")} /> Paid so far{short && " (over budget)"}</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-3.5 border-t-2 border-dashed border-aurora-300" /> Budget put aside</span>
        {short && <span className="inline-flex items-center gap-1.5 font-semibold text-rose-700 dark:text-rose-300">-৳ Shortfall by then</span>}
      </div>
    </Card>
  );
}

function Award({ s }: { s: Scholarship }) {
  return (
    <motion.li
      variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: EASE } } }}
      whileHover={{ y: -2 }}
      className="rounded-xl bg-paper-soft p-4 ring-1 ring-inset ring-polaris-500/12 transition-[box-shadow] hover:shadow-[0_10px_24px_-14px_rgba(0,0,0,0.5)] hover:ring-polaris-500/35 dark:bg-white/[0.03]"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[14px] font-semibold text-ink">{s.name}</span>
        <CoverageTag coverage={s.coverage} />
        {s.bangladeshEligible && (
          <span className="rounded bg-polaris-500/12 px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.1em] text-polaris-700 dark:text-polaris-300">
            BD eligible
          </span>
        )}
      </div>
      <div className="mt-1 text-[12px] text-ink-dim">{s.host} · {s.value}</div>
      <p className="mt-2 text-[12.5px] leading-relaxed text-ink">{s.gapImpact}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-ink-dim">
        {s.typicalWindow && <span>{s.typicalWindow}</span>}
        {s.officialUrl && (
          <a
            href={s.officialUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-polaris-700 underline-offset-2 hover:underline dark:text-polaris-300"
          >
            Official page <ExternalIcon />
          </a>
        )}
      </div>
    </motion.li>
  );
}

function ResultSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Working out the numbers">
      {[190, 220, 200].map((h, i) => (
        <Card key={i} className="relative overflow-hidden p-6" style={{ height: h }}>
          <div className="h-3 w-28 animate-pulse rounded bg-ink/[0.08] dark:bg-white/[0.08]" />
          <div className="mt-4 h-10 w-44 animate-pulse rounded-lg bg-ink/[0.08] dark:bg-white/[0.08]" />
          <div className="mt-5 h-3 w-full animate-pulse rounded bg-ink/[0.06] dark:bg-white/[0.06]" />
        </Card>
      ))}
    </div>
  );
}

function ExternalIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M7 17 17 7M9 7h8v8" />
    </svg>
  );
}

/* ─────────────────────────── inputs ─────────────────────────── */

function Field({ label, value, children }: { label: string; value?: string; children: React.ReactNode }) {
  return (
    <div className="mb-6 last:mb-0">
      <div className="mb-2.5 flex items-baseline justify-between gap-3">
        <span className="text-[12px] font-semibold text-ink">{label}</span>
        {value && (
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={value}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.16 }}
              className="font-serif text-[15px] font-bold text-ink tabular-nums"
            >
              {value}
            </motion.span>
          </AnimatePresence>
        )}
      </div>
      {children}
    </div>
  );
}

/** Chips with one sliding selection, so changing the choice reads as a move. */
function Segmented({
  name, options, value, onChange, accent,
}: {
  name: string;
  options: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
  accent: "copper" | "ink";
}) {
  return (
    <div role="radiogroup" aria-label={name === "country" ? "Country" : "University tier"} className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.id)}
            className={cn(
              "relative rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-polaris-400/60",
              on ? (accent === "copper" ? "text-[#fff8ec]" : "text-paper") : "bg-paper-soft text-ink-dim hover:bg-paper-deep hover:text-ink dark:bg-white/[0.05] dark:hover:bg-white/[0.09]",
            )}
          >
            {on && (
              <motion.span
                layoutId={`aff-${name}`}
                className={cn(
                  "absolute inset-0 rounded-lg shadow-[0_4px_12px_-4px_rgba(0,0,0,0.45)]",
                  accent === "copper" ? "bg-gradient-to-b from-polaris-400 to-polaris-600" : "bg-ink",
                )}
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function Range({
  min, max, step, value, onChange, label, valueText, tone, marker, ticks,
}: {
  min: number; max: number; step: number; value: number;
  onChange: (n: number) => void;
  label: string; valueText: string;
  tone: "aurora" | "rose" | "copper";
  marker?: { at: number; label: string; onPick: () => void };
  ticks?: number;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  const color = tone === "rose" ? "#B8546A" : tone === "aurora" ? "#5B8C6D" : "#c9844d";
  const markerPct = marker ? ((Math.min(max, Math.max(min, marker.at)) - min) / (max - min)) * 100 : 0;
  return (
    <div className={cn("relative", marker && "pt-6")}>
      {marker && (
        <motion.button
          type="button"
          onClick={marker.onPick}
          initial={false}
          animate={{ left: `${markerPct}%`, x: `-${markerPct}%` }}
          transition={{ type: "spring", stiffness: 170, damping: 22 }}
          className="absolute top-0 whitespace-nowrap rounded-md px-1 text-[10.5px] font-semibold text-ink-dim transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-polaris-400/60"
          title="Set the budget to match the cost"
        >
          {marker.label}
        </motion.button>
      )}
      {marker && (
        <motion.span
          aria-hidden
          initial={false}
          animate={{ left: `${markerPct}%` }}
          transition={{ type: "spring", stiffness: 170, damping: 22 }}
          className="pointer-events-none absolute top-[17px] h-[16px] w-[2px] -translate-x-1/2 rounded-full bg-ink/70 dark:bg-paper/70"
        />
      )}
      <input
        type="range" min={min} max={max} step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={label}
        aria-valuetext={valueText}
        className="polaris-range relative h-5 w-full cursor-pointer"
        style={{ ["--fill" as string]: `${pct}%`, ["--accent" as string]: color }}
      />
      {ticks && (
        <div className="pointer-events-none mt-1 flex justify-between px-[7px]">
          {Array.from({ length: ticks }, (_, i) => (
            <span key={i} className={cn("h-1.5 w-px", i + min <= value ? "bg-ink/60 dark:bg-paper/60" : "bg-ink/25 dark:bg-paper/25")} />
          ))}
        </div>
      )}
    </div>
  );
}

function CoverageTag({ coverage }: { coverage: Scholarship["coverage"] }) {
  const map = {
    full: { label: "Full cost", cls: "bg-aurora-500/14 text-aurora-700 dark:text-aurora-200" },
    substantial: { label: "Tuition", cls: "bg-polaris-500/14 text-polaris-700 dark:text-polaris-300" },
    partial: { label: "Partial", cls: "bg-ink/[0.06] text-ink-dim dark:bg-white/[0.08]" },
    unknown: { label: "Unstated", cls: "bg-ink/[0.06] text-ink-dim dark:bg-white/[0.08]" },
  }[coverage];
  return (
    <span className={cn("rounded px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.1em]", map.cls)}>
      {map.label}
    </span>
  );
}
