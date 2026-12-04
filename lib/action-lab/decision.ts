import type { DecisionChange, DecisionResult } from "./types";

/**
 * Decision Twin analysis without a model.
 *
 * The earlier fallback returned one fixed paragraph whatever the student
 * typed - "switch to Canada" and "my SAT moved earlier" got the same advice.
 * This reads what kind of change it is and builds the summary, plan diff and
 * planning indicator from the student's actual numbers. The model path reuses
 * the same plan diff and only replaces the reasons with its own.
 */

export type DecisionInput = {
  event: string;
  currentScore: number;
  targetScore: number;
  weeklyHours: number;
  budgetBdt: number;
  targetCountry: string;
};

export type DecisionKind =
  | "test-earlier" | "test-later" | "hours-down" | "hours-up"
  | "country" | "budget-down" | "budget-up" | "score-up" | "score-down" | "general";

type Lang = "en" | "bn";
type Analysis = Omit<DecisionResult, "source" | "model"> & { kind: DecisionKind; country: string };

const BASELINE = 41;
const COUNTRIES: Array<[RegExp, string]> = [
  [/\bcanad/i, "Canada"],
  [/\b(uk|united kingdom|britain|england|scotland)\b/i, "United Kingdom"],
  [/\bgerman/i, "Germany"],
  [/\baustralia/i, "Australia"],
  [/\b(us|usa|united states|america)\b/i, "United States"],
];

function detectCountry(event: string): string | null {
  // "from the US to Canada": the destination is the last country named.
  let found: { name: string; at: number } | null = null;
  for (const [pattern, name] of COUNTRIES) {
    const global = new RegExp(pattern.source, "gi");
    for (const match of event.matchAll(global)) {
      if (!found || (match.index ?? 0) > found.at) found = { name, at: match.index ?? 0 };
    }
  }
  return found?.name ?? null;
}

/** A new SAT total mentioned in the text ("I scored 1410"). */
function mentionedScore(event: string): number | null {
  const match = /\b(1[0-6]\d0|[4-9]\d0)\b/.exec(event);
  return match ? Number(match[1]) : null;
}

export function classifyDecision(input: DecisionInput): DecisionKind {
  const text = input.event.toLowerCase();
  const test = /\b(sat|ielts|toefl|test|exam|পরীক্ষা)/.test(text);
  if (test && /(earlier|sooner|moved up|forward|brought forward|এগিয়ে)/.test(text)) return "test-earlier";
  if (test && /(later|postpon|delay|pushed back|পিছিয়ে)/.test(text)) return "test-later";
  if (/(switch|change|move|instead|target).{0,40}(country|canad|uk\b|united kingdom|german|australia|\bus\b|usa|united states)/.test(text) || /দেশ/.test(text)) return "country";
  const hours = /(hour|time|week|ঘণ্টা|সময়)/.test(text);
  const fromTo = /from\s+(\d{1,2})\s+to\s+(\d{1,2})/.exec(text);
  if (hours && fromTo) return Number(fromTo[2]) < Number(fromTo[1]) ? "hours-down" : "hours-up";
  if (hours && /(drop|less|fewer|reduc|cut|lost|lower|কম)/.test(text)) return "hours-down";
  if (hours && /(more|increase|extra|gain|বেশি)/.test(text)) return "hours-up";
  if (/(budget|money|fund|afford|cost|fee|টাকা|বাজেট)/.test(text)) {
    return /(more|increase|raise|scholarship (won|awarded)|got a scholarship|বেড়)/.test(text) ? "budget-up" : "budget-down";
  }
  const score = mentionedScore(text);
  if (score !== null && /(score|scored|got|result|mock|স্কোর)/.test(text)) {
    return score >= input.currentScore ? "score-up" : "score-down";
  }
  return "general";
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const bdt = (value: number) => new Intl.NumberFormat("en-IN").format(Math.round(value));

function indicatorAfter(input: DecisionInput, kind: DecisionKind, country: string): number {
  const gap = Math.max(0, input.targetScore - input.currentScore);
  let value = BASELINE;
  value += clamp(Math.round((input.weeklyHours - 12) / 2), -6, 4);
  value -= Math.round(Math.max(0, gap - 150) / 60);
  const kindEffect: Record<DecisionKind, number> = {
    "test-earlier": gap > 100 ? -3 : 1,
    "test-later": 2,
    "hours-down": -1,
    "hours-up": 1,
    country: { Canada: 4, Germany: 4, Australia: 3, "United Kingdom": 1, "United States": 0 }[country] ?? 0,
    "budget-down": -2,
    "budget-up": 2,
    "score-up": 3,
    "score-down": -3,
    general: 0,
  };
  value += kindEffect[kind];
  if (kind === "score-up" || kind === "score-down") {
    const score = mentionedScore(input.event);
    if (score !== null) value += Math.round((score - input.currentScore) / 40);
  }
  return clamp(value, 8, 82);
}

/** Weeks to close the SAT gap at roughly 2.5 points per focused weekly hour. */
function weeksToClose(gap: number, hours: number): number {
  return gap <= 0 ? 0 : Math.max(1, Math.ceil(gap / Math.max(5, hours * 2.5)));
}

const COUNTRY_NOTES: Record<string, { en: string; bn: string; apps: [string, string]; funding: [string, string]; testFirst: boolean }> = {
  Canada: {
    en: "Canadian universities weigh grades and course prerequisites heavily and most do not require the SAT; IELTS and the study-permit proof of funds matter more.",
    bn: "কানাডার বিশ্ববিদ্যালয় গ্রেড ও কোর্স-পূর্বশর্তকে বেশি গুরুত্ব দেয়, বেশিরভাগ SAT চায় না; IELTS ও স্টাডি পারমিটের আর্থিক প্রমাণ বেশি জরুরি।",
    apps: ["Direct applications per university and province", "প্রতিটি বিশ্ববিদ্যালয়ে সরাসরি আবেদন"],
    funding: ["Entrance scholarships plus proof of funds", "এন্ট্রান্স স্কলারশিপ ও আর্থিক প্রমাণ"],
    testFirst: false,
  },
  "United Kingdom": {
    en: "UK admissions are course-specific through UCAS: predicted grades and one personal statement for a single subject carry the decision.",
    bn: "যুক্তরাজ্যে UCAS-এর মাধ্যমে বিষয়ভিত্তিক ভর্তি হয়: প্রত্যাশিত গ্রেড ও একটি বিষয়কেন্দ্রিক পার্সোনাল স্টেটমেন্টই মূল।",
    apps: ["One UCAS personal statement for one subject", "একটি বিষয়ের জন্য একটি UCAS স্টেটমেন্ট"],
    funding: ["Limited aid: plan for the full cost", "সহায়তা সীমিত: পুরো খরচের পরিকল্পনা"],
    testFirst: false,
  },
  Germany: {
    en: "Germany has low or no tuition at public universities, but needs a blocked account as proof of funds and often a qualification check through uni-assist.",
    bn: "জার্মানির সরকারি বিশ্ববিদ্যালয়ে টিউশন কম বা নেই, তবে আর্থিক প্রমাণ হিসেবে ব্লকড অ্যাকাউন্ট ও প্রায়ই uni-assist যাচাই লাগে।",
    apps: ["uni-assist qualification check, then program applications", "uni-assist যাচাই, তারপর প্রোগ্রামে আবেদন"],
    funding: ["Blocked account at the current required amount", "নির্ধারিত অঙ্কের ব্লকড অ্যাকাউন্ট"],
    testFirst: false,
  },
  Australia: {
    en: "Australian admissions rely on academic results and IELTS; tuition is high, so merit scholarships need to be planned from the start.",
    bn: "অস্ট্রেলিয়ায় একাডেমিক ফল ও IELTS মূল; টিউশন বেশি, তাই শুরু থেকেই মেধাবৃত্তির পরিকল্পনা দরকার।",
    apps: ["Direct applications with academic transcripts", "একাডেমিক ট্রান্সক্রিপ্টসহ সরাসরি আবেদন"],
    funding: ["Merit scholarships searched early", "আগেভাগে মেধাবৃত্তি খোঁজা"],
    testFirst: false,
  },
  "United States": {
    en: "Selective US admissions are holistic: test scores, essays, recommendations and demonstrated impact are all read together.",
    bn: "যুক্তরাষ্ট্রের প্রতিযোগিতামূলক ভর্তি সামগ্রিক: টেস্ট স্কোর, প্রবন্ধ, সুপারিশ ও প্রভাব একসঙ্গে বিবেচিত হয়।",
    apps: ["Common App essays and recommendations", "কমন অ্যাপ প্রবন্ধ ও সুপারিশপত্র"],
    funding: ["Need-based aid and the CSS Profile", "প্রয়োজনভিত্তিক সহায়তা ও CSS Profile"],
    testFirst: true,
  },
};

function change(area: string, before: string, after: string, reason: string): DecisionChange {
  return { area, before, after, reason };
}

/** "from 14 to 8 hours": the sentence states the new weekly hours. */
export function statedHours(event: string): number | null {
  const match = /from\s+(\d{1,2})\s+to\s+(\d{1,2})/i.exec(event);
  if (!match || !/(hour|time|week|ঘণ্টা|সময়)/i.test(event)) return null;
  const hours = Number(match[2]);
  return hours >= 1 && hours <= 80 ? hours : null;
}

export function analyseDecision(raw: DecisionInput, lang: Lang): Analysis {
  const bn = lang === "bn";
  // What the student wrote wins over a form field they did not update.
  const input = { ...raw, weeklyHours: statedHours(raw.event) ?? raw.weeklyHours };
  const kind = classifyDecision(input);
  const country = kind === "country" ? detectCountry(input.event) ?? input.targetCountry : input.targetCountry;
  const gap = Math.max(0, input.targetScore - input.currentScore);
  const hours = input.weeklyHours;
  const weeks = weeksToClose(gap, hours);
  const testHours = clamp(Math.round(hours * 0.5), 1, hours);
  const projectHours = clamp(Math.round(hours * 0.3), 0, hours - testHours);
  const adminHours = Math.max(0, hours - testHours - projectHours);
  const t = (en: string, bnText: string) => (bn ? bnText : en);

  let summary: string;
  let nextAction: string;
  let evidenceToCollect: string;
  let changes: DecisionChange[];

  switch (kind) {
    case "test-earlier":
      summary = gap > 0
        ? t(`Your test date moved earlier, so the ${gap}-point gap to ${input.targetScore} has to close in less time. At ${hours} h/week that is roughly ${weeks} weeks of focused work, so testing becomes the constraint and everything else holds steady.`,
            `পরীক্ষার তারিখ এগিয়ে আসায় ${input.targetScore}-এ পৌঁছানোর ${gap} পয়েন্টের ঘাটতি কম সময়ে পূরণ করতে হবে। সপ্তাহে ${hours} ঘণ্টায় প্রায় ${weeks} সপ্তাহের মনোযোগী কাজ লাগবে, তাই এখন পরীক্ষাই মূল সীমাবদ্ধতা।`)
        : t(`You are already at your ${input.targetScore} target, so the earlier date is an advantage: lock the score in and give the freed weeks to applications.`,
            `আপনি ইতিমধ্যে ${input.targetScore} লক্ষ্যে আছেন, তাই আগের তারিখ সুবিধাজনক: স্কোর নিশ্চিত করে বাকি সপ্তাহগুলো আবেদনে দিন।`);
      changes = [
        change(t("Test preparation", "পরীক্ষার প্রস্তুতি"), t("Mixed practice spread across the term", "পুরো টার্মে মিশ্র অনুশীলন"), t(`${testHours} h/week of timed sections on your two weakest skills`, `সপ্তাহে ${testHours} ঘণ্টা দুর্বলতম দুই দক্ষতায় সময়বদ্ধ অনুশীলন`), t("Less time means only the highest-yield practice survives.", "সময় কম, তাই শুধু সবচেয়ে কার্যকর অনুশীলন থাকবে।")),
        change(t("Project evidence", "প্রকল্পের প্রমাণ"), t("Two parallel deliverables", "দুটি সমান্তরাল কাজ"), t("One flagship deliverable; other features paused", "একটি প্রধান কাজ; বাকিগুলো স্থগিত"), t("Protects evidence quality while test load peaks.", "পরীক্ষার চাপের সময় প্রমাণের মান রক্ষা করে।")),
        change(t("Review cadence", "পর্যালোচনার গতি"), t("Monthly score check", "মাসিক স্কোর যাচাই"), t("Full timed mock every Friday", "প্রতি শুক্রবার পূর্ণ সময়ের মক"), t("An earlier date needs a faster feedback loop.", "আগের তারিখে দ্রুত ফিডব্যাক দরকার।")),
      ];
      nextAction = t("Confirm the new test date today, then sit one full timed mock this week to set your real baseline.", "আজই নতুন তারিখ নিশ্চিত করুন, তারপর এ সপ্তাহে একটি পূর্ণ সময়ের মক দিয়ে আসল ভিত্তি ঠিক করুন।");
      evidenceToCollect = t("The updated registration, the mock score, and an error log grouped by skill.", "হালনাগাদ নিবন্ধন, মক স্কোর এবং দক্ষতাভিত্তিক ভুলের তালিকা।");
      break;

    case "test-later":
      summary = t(`The later date buys time: the ${gap}-point gap now fits a steadier build at ${hours} h/week, and some hours can move back to your project and essays.`,
                  `পরের তারিখে সময় বেড়েছে: ${gap} পয়েন্টের ঘাটতি সপ্তাহে ${hours} ঘণ্টায় স্থিরভাবে পূরণ করা যাবে, কিছু সময় প্রকল্প ও প্রবন্ধে দেওয়া যাবে।`);
      changes = [
        change(t("Test preparation", "পরীক্ষার প্রস্তুতি"), t("Compressed cram blocks", "চাপা প্রস্তুতি"), t(`${Math.max(2, Math.round(hours * 0.4))} h/week of steady skill work`, `সপ্তাহে ${Math.max(2, Math.round(hours * 0.4))} ঘণ্টা স্থির অনুশীলন`), t("Spaced practice retains more than cramming.", "ধাপে ধাপে অনুশীলন বেশি মনে থাকে।")),
        change(t("Project evidence", "প্রকল্পের প্রমাণ"), t("Paused for testing", "পরীক্ষার জন্য স্থগিত"), t("Flagship milestone restarted", "প্রধান মাইলস্টোন পুনরায় শুরু"), t("The extra weeks are best spent on proof of impact.", "বাড়তি সময় প্রভাবের প্রমাণে দিন।")),
        change(t("Applications", "আবেদন"), t("Essays deferred", "প্রবন্ধ পিছিয়ে রাখা"), t("Personal statement draft started", "পার্সোনাল স্টেটমেন্টের খসড়া শুরু"), t("Early drafts get more revision cycles.", "আগে খসড়া করলে বেশি সংশোধন সম্ভব।")),
      ];
      nextAction = t("Update the registration, then move two weekly hours from test prep to your flagship project.", "নিবন্ধন হালনাগাদ করুন, তারপর সাপ্তাহিক দুই ঘণ্টা পরীক্ষা থেকে প্রধান প্রকল্পে সরান।");
      evidenceToCollect = t("Updated registration, a dated project milestone, and an essay outline.", "হালনাগাদ নিবন্ধন, তারিখসহ প্রকল্প মাইলস্টোন এবং প্রবন্ধের রূপরেখা।");
      break;

    case "hours-down":
      summary = t(`With ${hours} h/week, the plan has to drop work, not stretch it. The ${gap}-point SAT gap alone needs about ${weeks} weeks at this pace, so testing keeps priority and low-yield activities pause.`,
                  `সপ্তাহে ${hours} ঘণ্টায় পরিকল্পনা ছোট করতে হবে, টেনে লম্বা নয়। শুধু ${gap} পয়েন্টের SAT ঘাটতিতেই এই গতিতে প্রায় ${weeks} সপ্তাহ লাগবে, তাই পরীক্ষা অগ্রাধিকারে থাকবে।`);
      changes = [
        change(t("Weekly time", "সাপ্তাহিক সময়"), t("Spread across four or five activities", "চার-পাঁচটি কাজে ছড়ানো"), t(`${testHours} h test · ${projectHours} h project · ${adminHours} h applications`, `${testHours} ঘণ্টা পরীক্ষা · ${projectHours} ঘণ্টা প্রকল্প · ${adminHours} ঘণ্টা আবেদন`), t("A fixed split stops the urgent from eating the important.", "নির্দিষ্ট ভাগ জরুরি কাজকে গুরুত্বপূর্ণ কাজ খেয়ে ফেলতে দেয় না।")),
        change(t("Project evidence", "প্রকল্পের প্রমাণ"), t("Feature-by-feature build", "একটির পর একটি ফিচার"), t("Smallest version that proves impact", "প্রভাব প্রমাণের সবচেয়ে ছোট সংস্করণ"), t("Admissions read outcomes, not feature lists.", "ভর্তিতে ফলাফল দেখা হয়, ফিচারের তালিকা নয়।")),
        change(t("Extracurriculars", "সহশিক্ষা"), t("Several light commitments", "কয়েকটি হালকা দায়িত্ব"), t("Keep one, pause the rest", "একটি রেখে বাকিগুলো স্থগিত"), t("Depth in one beats thin presence in many.", "অনেকগুলোর চেয়ে একটিতে গভীরতা ভালো।")),
      ];
      nextAction = t("List this week's commitments and pause anything that doesn't move testing or your flagship project.", "এ সপ্তাহের কাজের তালিকা করুন এবং যা পরীক্ষা বা প্রধান প্রকল্পকে এগোয় না তা স্থগিত করুন।");
      evidenceToCollect = t("A one-week time log and the list of paused commitments.", "এক সপ্তাহের সময়ের হিসাব ও স্থগিত কাজের তালিকা।");
      break;

    case "hours-up":
      summary = t(`${hours} h/week opens room for depth. Put the extra time where it compounds: closing the ${gap}-point gap faster (about ${weeks} weeks now) and shipping a measurable project outcome.`,
                  `সপ্তাহে ${hours} ঘণ্টা গভীর কাজের সুযোগ দেয়। বাড়তি সময় দিন ${gap} পয়েন্টের ঘাটতি দ্রুত পূরণে (এখন প্রায় ${weeks} সপ্তাহ) এবং পরিমাপযোগ্য প্রকল্প ফলাফলে।`);
      changes = [
        change(t("Test preparation", "পরীক্ষার প্রস্তুতি"), t("Maintenance practice", "রক্ষণাবেক্ষণমূলক অনুশীলন"), t(`${testHours} h/week of targeted sections`, `সপ্তাহে ${testHours} ঘণ্টা লক্ষ্যভিত্তিক অনুশীলন`), t("More hours only help when they hit weak skills.", "বাড়তি সময় দুর্বল দক্ষতায় দিলেই কাজে লাগে।")),
        change(t("Project evidence", "প্রকল্পের প্রমাণ"), t("One small deliverable", "একটি ছোট কাজ"), t("A measured outcome: users, results or a publication", "পরিমাপযোগ্য ফলাফল: ব্যবহারকারী, ফল বা প্রকাশনা"), t("Numbers make the project checkable.", "সংখ্যা প্রকল্পকে যাচাইযোগ্য করে।")),
        change(t("Applications", "আবেদন"), t("Planned for later", "পরে করার পরিকল্পনা"), t("Early essay draft and recommender list", "প্রবন্ধের প্রাথমিক খসড়া ও সুপারিশকারীর তালিকা"), t("Spare hours are cheapest to spend early.", "বাড়তি সময় আগে খরচ করাই ভালো।")),
      ];
      nextAction = t("Add one timed section and one project block to this week's calendar.", "এ সপ্তাহের ক্যালেন্ডারে একটি সময়বদ্ধ সেকশন ও একটি প্রকল্প ব্লক যোগ করুন।");
      evidenceToCollect = t("Completed calendar blocks and a weekly score and output log.", "সম্পন্ন ক্যালেন্ডার ব্লক এবং সাপ্তাহিক স্কোর ও কাজের হিসাব।");
      break;

    case "country": {
      const note = COUNTRY_NOTES[country] ?? COUNTRY_NOTES["United States"];
      summary = t(`Switching to ${country} changes what the application is judged on. ${note.en}`, `${country} বেছে নিলে আবেদনের মূল্যায়নের ভিত্তি বদলায়। ${note.bn}`);
      changes = [
        change(t("Testing", "পরীক্ষা"), t("SAT-centred plan", "SAT-কেন্দ্রিক পরিকল্পনা"), note.testFirst ? t(`SAT to ${input.targetScore} plus IELTS`, `SAT ${input.targetScore} ও IELTS`) : t("IELTS first; SAT only where a program asks", "আগে IELTS; প্রোগ্রাম চাইলে তবেই SAT"), t("Test only for what the new system actually reads.", "নতুন পদ্ধতিতে যা দেখা হয় শুধু সেটির পরীক্ষা দিন।")),
        change(t("Applications", "আবেদন"), t("US-style essays", "যুক্তরাষ্ট্রধর্মী প্রবন্ধ"), bn ? note.apps[1] : note.apps[0], t("Each system has its own application format.", "প্রতিটি পদ্ধতির নিজস্ব আবেদন কাঠামো আছে।")),
        change(t("Funding", "অর্থায়ন"), t("Need-based US aid", "যুক্তরাষ্ট্রের প্রয়োজনভিত্তিক সহায়তা"), bn ? note.funding[1] : note.funding[0], t(`Budget: BDT ${bdt(input.budgetBdt)}; check it against the full yearly cost.`, `বাজেট: ${bdt(input.budgetBdt)} টাকা; পুরো বার্ষিক খরচের সঙ্গে মিলিয়ে দেখুন।`)),
      ];
      nextAction = t(`Shortlist three ${country} programs and record each one's entry requirements and deadline from the official page.`, `${country}-এর তিনটি প্রোগ্রাম বাছাই করে অফিসিয়াল পাতা থেকে প্রতিটির শর্ত ও সময়সীমা লিখে রাখুন।`);
      evidenceToCollect = t("A shortlist with official requirement links and deadlines.", "অফিসিয়াল লিংক ও সময়সীমাসহ সংক্ষিপ্ত তালিকা।");
      break;
    }

    case "budget-down":
    case "budget-up":
      summary = kind === "budget-down"
        ? t(`At BDT ${bdt(input.budgetBdt)}, paid options should be the last resort: free official practice first, fee waivers on applications, and scholarships that cover the full cost.`,
            `${bdt(input.budgetBdt)} টাকায় পেইড বিকল্প শেষ উপায়: আগে বিনামূল্যের অফিসিয়াল অনুশীলন, আবেদনে ফি মওকুফ, এবং পূর্ণ খরচের বৃত্তি।`)
        : t(`A larger budget (BDT ${bdt(input.budgetBdt)}) widens the list, but spend it where it changes outcomes: an official mock, test fees, and application fees for well-matched programs.`,
            `বাড়তি বাজেট (${bdt(input.budgetBdt)} টাকা) তালিকা বড় করে, তবে যেখানে ফল বদলায় সেখানে খরচ করুন: অফিসিয়াল মক, পরীক্ষার ফি ও মানানসই প্রোগ্রামের আবেদন ফি।`);
      changes = [
        change(t("Test preparation", "পরীক্ষার প্রস্তুতি"), t("Paid course", "পেইড কোর্স"), t("Free official practice (Bluebook, Khan Academy)", "বিনামূল্যের অফিসিয়াল অনুশীলন (Bluebook, Khan Academy)"), t("Official material matches the real test best.", "অফিসিয়াল উপকরণ আসল পরীক্ষার সবচেয়ে কাছাকাছি।")),
        change(t("Applications", "আবেদন"), t("A wide list", "বড় তালিকা"), t("Fee waivers and fewer, sharper applications", "ফি মওকুফ ও কম কিন্তু লক্ষ্যভেদী আবেদন"), t("Every fee should buy a realistic chance.", "প্রতিটি ফি যেন বাস্তব সুযোগ কেনে।")),
        change(t("Funding", "অর্থায়ন"), t("Searched later", "পরে খোঁজা"), t("Scholarship shortlist built now", "এখনই বৃত্তির তালিকা"), t("Many full awards close before applications do.", "অনেক পূর্ণ বৃত্তি আবেদনের আগেই বন্ধ হয়।")),
      ];
      nextAction = t("Request fee waivers where offered and build a five-scholarship shortlist this week.", "যেখানে সম্ভব ফি মওকুফ চান এবং এ সপ্তাহে পাঁচটি বৃত্তির তালিকা করুন।");
      evidenceToCollect = t("Fee-waiver confirmations and a scholarship sheet with deadlines.", "ফি মওকুফের নিশ্চয়তা ও সময়সীমাসহ বৃত্তির তালিকা।");
      break;

    case "score-up":
    case "score-down": {
      const score = mentionedScore(input.event) ?? input.currentScore;
      const remaining = Math.max(0, input.targetScore - score);
      summary = kind === "score-up"
        ? t(`A ${score} moves you ${score - input.currentScore} points up; ${remaining > 0 ? `${remaining} points remain to ${input.targetScore}` : `you have reached your ${input.targetScore} target`}. ${remaining > 0 ? "Keep the routine that produced it and aim the next block at your weakest section." : "Shift test hours to your project and essays."}`,
            `${score} স্কোরে আপনি ${score - input.currentScore} পয়েন্ট এগিয়েছেন; ${remaining > 0 ? `${input.targetScore}-এ পৌঁছাতে আরও ${remaining} পয়েন্ট বাকি` : `আপনি ${input.targetScore} লক্ষ্যে পৌঁছেছেন`}।`)
        : t(`A ${score} is ${input.currentScore - score} points below your last result, which usually means one section slipped rather than everything. Find that section before changing the whole plan.`,
            `${score} আগের ফলের চেয়ে ${input.currentScore - score} পয়েন্ট কম; সাধারণত একটি সেকশন পিছিয়ে পড়ে। পুরো পরিকল্পনা বদলানোর আগে সেটি খুঁজুন।`);
      changes = [
        change(t("Test preparation", "পরীক্ষার প্রস্তুতি"), t(`Plan built on ${input.currentScore}`, `${input.currentScore}-ভিত্তিক পরিকল্পনা`), remaining > 0 ? t(`Targeted work on the ${remaining}-point gap`, `${remaining} পয়েন্টের ঘাটতিতে লক্ষ্যভিত্তিক কাজ`) : t("Maintenance only", "শুধু ধরে রাখা"), t("The plan should follow the newest score.", "পরিকল্পনা সর্বশেষ স্কোর অনুসরণ করবে।")),
        change(t("Review cadence", "পর্যালোচনার গতি"), t("Score checked monthly", "মাসিক স্কোর যাচাই"), t("Section-level review after every mock", "প্রতিটি মকের পর সেকশনভিত্তিক পর্যালোচনা"), t("Section trends show where points are won or lost.", "সেকশনের প্রবণতা দেখায় কোথায় পয়েন্ট বাড়ে-কমে।")),
        change(t("Project evidence", "প্রকল্পের প্রমাণ"), t("Waiting on testing", "পরীক্ষার অপেক্ষায়"), remaining > 0 ? t("Steady weekly block kept", "সাপ্তাহিক ব্লক বজায়") : t("More hours moved here", "এখানে বেশি সময় স্থানান্তর"), t("Testing is necessary but rarely sufficient.", "পরীক্ষা জরুরি, তবে যথেষ্ট নয়।")),
      ];
      nextAction = t("Break the new score down by section and set next week's practice on the lowest one.", "নতুন স্কোর সেকশন অনুযায়ী ভাগ করুন এবং সবচেয়ে কম সেকশনে আগামী সপ্তাহের অনুশীলন ঠিক করুন।");
      evidenceToCollect = t("The official or mock score report with section scores.", "সেকশনভিত্তিক স্কোরসহ অফিসিয়াল বা মক স্কোর রিপোর্ট।");
      break;
    }

    default:
      summary = t(`Polaris re-weighed the plan around "${input.event.trim().slice(0, 140)}". The ${gap}-point SAT gap (about ${weeks} weeks at ${hours} h/week) and a BDT ${bdt(input.budgetBdt)} budget stay the main constraints.`,
                  `"${input.event.trim().slice(0, 140)}" অনুযায়ী পরিকল্পনা পুনর্বিবেচনা করা হয়েছে। ${gap} পয়েন্টের SAT ঘাটতি (সপ্তাহে ${hours} ঘণ্টায় প্রায় ${weeks} সপ্তাহ) ও ${bdt(input.budgetBdt)} টাকার বাজেট মূল সীমাবদ্ধতা।`);
      changes = [
        change(t("Test preparation", "পরীক্ষার প্রস্তুতি"), t("Two mixed blocks each week", "সপ্তাহে ২টি মিশ্র অনুশীলন"), t(`${testHours} h/week on the weakest skills`, `সপ্তাহে ${testHours} ঘণ্টা দুর্বল দক্ষতায়`), t("The SAT gap is still the largest single constraint.", "SAT ঘাটতিই এখনও সবচেয়ে বড় সীমাবদ্ধতা।")),
        change(t("Project evidence", "প্রকল্পের প্রমাণ"), t("Two parallel deliverables", "দুটি সমান্তরাল কাজ"), t("One verifiable flagship outcome", "একটি যাচাইযোগ্য প্রধান ফলাফল"), t("One finished outcome reads stronger than two partial ones.", "দুটি অসম্পূর্ণের চেয়ে একটি সম্পূর্ণ ফল শক্তিশালী।")),
        change(t("Review cadence", "পর্যালোচনার গতি"), t("Monthly progress check", "মাসিক অগ্রগতি যাচাই"), t("Recalculate score and time every Friday", "প্রতি শুক্রবার স্কোর ও সময় পুনর্মূল্যায়ন"), t("Keeps the roadmap responsive to new evidence.", "পরিকল্পনাকে নতুন তথ্যের সঙ্গে মানিয়ে রাখে।")),
      ];
      nextAction = t("Write down exactly what changed and its date, then re-check this week's three most important tasks against it.", "ঠিক কী ও কবে বদলেছে লিখুন, তারপর এ সপ্তাহের তিনটি প্রধান কাজ সেই অনুযায়ী মিলিয়ে নিন।");
      evidenceToCollect = t("A dated note of the change and this week's revised task list.", "পরিবর্তনের তারিখসহ নোট ও এ সপ্তাহের সংশোধিত কাজের তালিকা।");
  }

  const probabilityAfter = indicatorAfter(input, kind, country);
  return {
    kind,
    country,
    summary,
    probabilityBefore: BASELINE,
    probabilityAfter,
    risk: probabilityAfter > BASELINE ? "lower" : probabilityAfter < BASELINE - 2 ? "higher" : "steady",
    changes,
    nextAction,
    evidenceToCollect,
  };
}
