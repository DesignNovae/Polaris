import type { NextRequest } from "next/server";
import { generateGemmaText, getGemmaModelId, hasGemmaKey } from "@/lib/llm/gemma";
import { searchDocs } from "@/lib/rag/search";
import { demoStudentBrief } from "@/lib/demo/strategist-context";
import { demoDeadlines } from "@/lib/demo/polaris";
import { rateLimit, limitDenied, rateLimitHeaders, clientKey } from "@/lib/ratelimit";
import { fail, parseJson, withErrorHandling } from "@/lib/api/respond";
import type { Lang } from "@/lib/i18n/strings";
import {
  BN_ERRORS,
  finalizeGeneratedLanguage,
  generationLanguageInstruction,
  requestLanguage,
} from "@/lib/i18n/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type DemoStrategistBody = {
  message?: unknown;
  history?: unknown;
  section?: unknown;
  profile?: unknown;
  roadmapSummary?: unknown;
  knowledgeNotes?: unknown;
};

function fallbackReply(message: string, section: string, lang: Lang): string {
  const lower = message.toLowerCase();
  if (lang === "bn") {
    if (lower.includes("week") || lower.includes("next") || lower.includes("সপ্তাহ") || lower.includes("পরবর্তী")) {
      return "এই সপ্তাহে একটি সময়বদ্ধ একাডেমিক ডায়াগনস্টিকের জন্য ৯০ মিনিট রাখুন, একটি প্রধান প্রকল্পের ফলাফল নির্ধারণ করুন এবং একজন সম্ভাব্য মেন্টরকে ইমেইল করুন। শেষে প্রমাণ রাখুন-একটি স্কোর, প্রকাশ্য কাজ বা নিশ্চিত বৈঠক।";
    }
    if (lower.includes("research") || lower.includes("গবেষণা")) {
      return "ছয় সপ্তাহে পরীক্ষা করা যায় এমন একটি ছোট প্রশ্ন দিয়ে শুরু করুন। সাম্প্রতিক পাঁচটি গবেষণাপত্র পড়ুন, এক পাতার প্রস্তাব লিখুন এবং আপনি যে ডেটাসেট, পদ্ধতি ও ফলাফল নিজে পরিচালনা করতে পারবেন তা উল্লেখ করে স্থানীয় শিক্ষকের সঙ্গে যোগাযোগ করুন।";
    }
    if (lower.includes("scholar") || lower.includes("fund") || lower.includes("স্কলার") || lower.includes("অর্থায়ন")) {
      return "এখনই বিশ্ববিদ্যালয় তালিকার সঙ্গে অর্থায়নের পরিকল্পনা যুক্ত করুন। যোগ্যতা, প্রয়োজনীয় প্রবন্ধ, আবেদনের সময়সীমা এবং সহায়তার পর মোট খরচ ট্র্যাক করুন। বাংলাদেশি আবেদনকারীদের জন্য উন্মুক্ত বৃত্তিকে অগ্রাধিকার দিন এবং উচ্চাকাঙ্ক্ষী বিশ্ববিদ্যালয়ের পাশাপাশি আর্থিকভাবে নিরাপদ বিকল্প রাখুন।";
    }
    return `${section} অংশের লক্ষ্যকে একটি কাজ, একটি সময়সীমা এবং একটি পরিমাপযোগ্য সমাপ্তির শর্তে রূপ দিন। সবচেয়ে গুরুত্বপূর্ণ ঘাটতি দিয়ে শুরু করুন এবং নতুন কার্যক্রম যোগ করার আগে ফলাফলের প্রমাণ সংগ্রহ করুন।`;
  }
  // English fallbacks answer from the demo student's own numbers and dates,
  // so a model outage still reads like advice for this student.
  const soon = demoDeadlines().filter((item) => item.status !== "done");
  const daysTo = (title: RegExp) => {
    const item = soon.find((deadline) => title.test(deadline.title));
    return item ? Math.max(0, Math.round((Date.parse(`${item.date}T00:00:00Z`) - Date.now()) / 86_400_000)) : null;
  };
  const ielts = daysTo(/IELTS/);
  const satRegistration = daysTo(/SAT registration/);
  if (/\b(week|next|today|priorit|start)/.test(lower)) {
    return [
      `With 14 hours this week, protect the two dates closest to you${satRegistration !== null ? `: SAT registration closes in ${satRegistration} days` : ""}${ielts !== null ? ` and your IELTS is in ${ielts} days` : ""}.`,
      "",
      "- **IELTS (6 h):** two timed Writing Task 2 essays and one full Listening paper - moving from 6.5 to 7.5 is mostly Writing.",
      "- **SAT (5 h):** register now, then one timed Math module; your 1320 to 1500 gap is the largest single lever on your profile.",
      "- **Flagship project (3 h):** ship one measurable improvement and record the number it changed.",
      "",
      "Finish the week with evidence: the registration confirmation, two marked essays, and the project metric.",
    ].join("\n");
  }
  if (/\b(sat|score|1500|math)\b/.test(lower)) {
    return "Your SAT is 1320 against a 1500 target - a 180-point gap, and testing is your biggest gap versus admits (84th vs ~95th percentile). At about 5 focused hours a week, plan roughly 15 weeks: one full Bluebook practice test to find the weaker section, then timed modules on that section only, rechecking every Friday.";
  }
  if (/\b(ielts|english|band|writing)\b/.test(lower)) {
    return `Your IELTS is 6.5${ielts !== null ? ` and the test is in ${ielts} days` : ""}. In that window the fastest band gain is Writing: two timed Task 2 essays a week against the official band descriptors, plus one full Listening paper. Book a speaking rehearsal with a teacher before test day.`;
  }
  if (/\b(research|project|portfolio)\b/.test(lower)) {
    return "You have 1 research or shipped project; recent admits show around 6. Make your current flagship count before starting another: give it a defined problem, real users, and one measured outcome. Then write a one-page summary a recommender can check.";
  }
  if (/(scholar|fund|aid\b|money|afford|cost|budget)/.test(lower)) {
    return "With about BDT 180,000 for tests and applications, plan funding alongside the list: use fee waivers where offered, file the CSS Profile for need-based aid at US universities that meet full need for international students, and add Canadian entrance scholarships as a financial safety. Check each award's eligibility for international undergraduates on its official page.";
  }
  if (/\b(mit|41|probab|chance)/.test(lower)) {
    return "The 41% is an illustrative planning indicator, not an admission probability. It is held back mainly by testing (SAT 1320, about the 84th percentile vs ~95th for admits) and evidence depth (3 sustained activities vs ~7, 1 shipped project vs ~6). Closing the SAT gap and finishing one flagship project move it most.";
  }
  return `For ${section}: your largest gaps are the SAT (1320 vs a 1500 target) and evidence depth (1 shipped project vs ~6 for admits). Turn your question into one action this week, give it a date, and keep the proof - a score, a link, or a confirmed meeting.`;
}

export const POST = withErrorHandling(async (req) => {
  const language = requestLanguage(req);
  const limit = await rateLimit(clientKey(req), "free", "public-demo");
  if (!limit.allowed) {
    return limitDenied(limit, language === "bn" ? BN_ERRORS.demoLimit : "Public Strategist limit reached. Please retry in a few minutes.", language);
  }

  const body = (await parseJson(req)) as DemoStrategistBody;
  const message = typeof body.message === "string" ? body.message.trim() : "";
  const section = typeof body.section === "string" ? body.section.slice(0, 40) : "roadmap";
  const roadmapSummary = typeof body.roadmapSummary === "string" ? body.roadmapSummary.slice(0, 900) : "";
  const knowledgeNotes = typeof body.knowledgeNotes === "string" ? body.knowledgeNotes.slice(0, 5000) : "";
  // The last few turns, so "what about the second one?" has something to
  // refer to. Bounded: 6 turns of at most 700 characters each.
  const history = Array.isArray(body.history)
    ? body.history
        .filter((item): item is { role: string; text: string } =>
          !!item && typeof item === "object"
          && typeof (item as { role?: unknown }).role === "string"
          && typeof (item as { text?: unknown }).text === "string")
        .slice(-6)
        .map((item) => `${item.role === "user" ? "STUDENT" : "POLARIS"}: ${item.text.replace(/\s+/g, " ").slice(0, 700)}`)
        .join("\n")
    : "";
  if (message.length < 2 || message.length > 1200) {
    return fail(400, language === "bn" ? "বার্তাটি ২ থেকে ১২০০ অক্ষরের মধ্যে হতে হবে।" : "Message must be between 2 and 1200 characters.");
  }

  const hits = await searchDocs(`${section} ${message} undergraduate Bangladesh`, null, 4);
  const evidence = hits.map((hit, index) => `[${index + 1}] ${hit.title}: ${hit.text.slice(0, 650)}`).join("\n\n");
  let text: string | null = null;
  const overrideKey = req.headers.get("x-polaris-gemma-key");

  if (hasGemmaKey(overrideKey)) {
    // A provider outage or a stalled stream falls through to the grounded
    // fallback reply below; it must never surface as a 500 in the chat.
    text = await generateGemmaText({
      system: `You are Polaris, the academic strategist for the specific student described in STUDENT PROFILE. ${generationLanguageInstruction(language)} Answer the question in your first sentence, then explain. Tailor every recommendation to this student's numbers, grade, budget, deadlines and roadmap, and cite those numbers when they matter. Never ask for information the profile already gives; if something is genuinely missing, state a reasonable assumption and continue. The student is applying for an undergraduate place, so recommend only undergraduate-level programs and scholarships (not master's awards such as Chevening or Commonwealth) unless asked. Ground factual claims in the supplied evidence and say when something must be checked on an official page. Keep it under 230 words. Use clean Markdown with 2-4 short paragraphs or bullets. Use tables only when they make a comparison clearer. For math, use valid LaTeX inside \\(...\\) for inline formulas or \\[...\\] for display formulas, and explain every formula in plain language. Never output raw LaTeX commands without delimiters. Be specific, budget-aware, and measurable. Never promise admission. Gemma 4 is the only generative model in this application.`,
      contents: `STUDENT PROFILE\n${demoStudentBrief()}\n\nCURRENT WORKSPACE: ${section}\nRECENT ACTIVITY: ${roadmapSummary || "None"}\nLEARNER KNOWLEDGE NOTES:\n${knowledgeNotes || "None saved"}\n\nCONVERSATION SO FAR\n${history || "This is the first message."}\n\nEVIDENCE\n${evidence}\n\nSTUDENT QUESTION\n${message}`,
      temperature: 0.35,
      maxOutputTokens: 600, // ~230 words; a smaller cap returns sooner
      thinkingLevel: "minimal",
      apiKey: overrideKey,
      abortSignal: AbortSignal.timeout(30_000),
    }).catch((error: unknown) => {
      console.warn("[public-demo] Strategist model unavailable; using fallback:", error instanceof Error ? error.message.slice(0, 200) : String(error));
      return null;
    });
  }

  const response = Response.json({
    text: finalizeGeneratedLanguage(
      text || fallbackReply(message, section, language),
      language,
    ),
    sources: hits.map(({ id, title, source }) => ({ id, title, source })),
    trace: {
      source: text ? "gemma4" : "deterministic-fallback",
      model: text ? getGemmaModelId() : "none",
      thinking: text ? "minimal" : "not-applicable",
    },
  });
  for (const [key, value] of Object.entries(rateLimitHeaders(limit))) response.headers.set(key, value);
  return response;
});
