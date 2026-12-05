/**
 * Bengali for interface copy added after the original catalogue: the new
 * Strategist, passport, benchmarks, affordability, achievements, roadmap
 * schedule card, Action Lab defaults and the demo student's seeded content.
 *
 * Found by walking every demo page in Bengali and collecting visible text
 * still in English. Proper names (universities, people, places, products and
 * tests) are deliberately left out: they stay in their official spelling.
 * Short fragments are listed too, because the localiser translates each text
 * node on its own and a sentence split by a number arrives in pieces.
 */
export const BN_ADDITIONS: Record<string, string> = {
  // Strategist
  "Your profile": "আপনার প্রোফাইল",
  "Ask the Strategist": "স্ট্র্যাটেজিস্টকে জিজ্ঞাসা করুন",
  "Ask about your path": "আপনার পথ নিয়ে জিজ্ঞাসা করুন",
  "Ask Strategist": "স্ট্র্যাটেজিস্টকে জিজ্ঞাসা",
  "Grounded in your profile, roadmap and cited sources.": "আপনার প্রোফাইল, রোডম্যাপ ও উল্লিখিত উৎসের ভিত্তিতে।",
  "Grounded in your profile, roadmap and cited sources. Check deadlines and requirements on official pages.":
    "আপনার প্রোফাইল, রোডম্যাপ ও উল্লিখিত উৎসের ভিত্তিতে। সময়সীমা ও শর্ত অফিসিয়াল পাতায় যাচাই করুন।",
  "What should we work on today?": "আজ আমরা কী নিয়ে কাজ করব?",
  "I know your profile, roadmap and deadlines. Ask about anything on your path and I'll answer with sources and a next step.":
    "আমি আপনার প্রোফাইল, রোডম্যাপ ও সময়সীমা জানি। আপনার পথের যেকোনো বিষয়ে জিজ্ঞাসা করুন, আমি উৎস ও পরবর্তী পদক্ষেপসহ উত্তর দেব।",
  "How can I help with your plan?": "আপনার পরিকল্পনায় কীভাবে সাহায্য করতে পারি?",
  "I read your profile, roadmap and deadlines, and I cite what I use.": "আমি আপনার প্রোফাইল, রোডম্যাপ ও সময়সীমা পড়ি এবং যা ব্যবহার করি তার উৎস জানাই।",
  "Plan my week": "আমার সপ্তাহের পরিকল্পনা করুন",
  "Why is my probability where it is?": "আমার সম্ভাবনা এমন কেন?",
  "What am I missing vs. admits?": "ভর্তি হওয়াদের তুলনায় আমার কী ঘাটতি আছে?",
  "Re-run my probability": "আমার সম্ভাবনা আবার হিসাব করুন",
  "Mode": "মোড",
  "Speed": "গতি",
  "Fast": "দ্রুত",
  "Balanced": "ভারসাম্যপূর্ণ",
  "Deep": "গভীর",
  "Short, quick answers": "সংক্ষিপ্ত, দ্রুত উত্তর",
  "The default": "ডিফল্ট",
  "Thinks longer": "আরও বেশি সময় নিয়ে ভাবে",
  "Balanced co-pilot": "ভারসাম্যপূর্ণ সহকারী",
  "Deep web research": "গভীর ওয়েব গবেষণা",
  "Step-by-step explainer": "ধাপে ধাপে ব্যাখ্যা",
  "Code-first": "কোড-প্রথম",
  "Consulting Polaris…": "Polaris-এর সঙ্গে পরামর্শ চলছে…",
  "Synced": "সিঙ্ক করা",
  "The Strategist reads these with your roadmap and deadlines on every answer.": "প্রতিটি উত্তরে স্ট্র্যাটেজিস্ট এগুলো আপনার রোডম্যাপ ও সময়সীমার সঙ্গে পড়ে।",
  "Your signals vs. available benchmarks": "আপনার সংকেত বনাম উপলব্ধ মানদণ্ড",
  "Hello!": "হ্যালো!",

  // Roadmap
  "Now growing": "এখন এগোচ্ছে",
  "Adapt plan": "পরিকল্পনা মানিয়ে নিন",
  "New setup": "নতুন সেটআপ",
  "Targets": "লক্ষ্য",
  "grown": "সম্পন্ন",
  "Prepared": "প্রস্তুত",
  "Later": "পরে",
  "Schedule workspace": "সময়সূচির কর্মক্ষেত্র",
  "Build the weekly schedule": "সাপ্তাহিক সময়সূচি তৈরি করুন",
  "Build weekly schedule": "সাপ্তাহিক সময়সূচি তৈরি করুন",
  "Building…": "তৈরি হচ্ছে…",
  "This saved roadmap is still available in the tree. Build a detailed schedule when you are ready; completed missions will be matched where possible.":
    "এই সংরক্ষিত রোডম্যাপটি গাছে এখনও রয়েছে। প্রস্তুত হলে বিস্তারিত সময়সূচি তৈরি করুন; সম্পন্ন মিশনগুলো যতটা সম্ভব মিলিয়ে নেওয়া হবে।",
  "units ·": "ইউনিট ·",

  // Deadlines (demo content)
  "SAT registration closes": "SAT নিবন্ধন বন্ধ হচ্ছে",
  "IELTS Academic test day": "IELTS Academic পরীক্ষার দিন",
  "Request teacher recommendations": "শিক্ষকের সুপারিশপত্র চাওয়া",
  "Personal statement: final draft": "পার্সোনাল স্টেটমেন্ট: চূড়ান্ত খসড়া",
  "Need-based aid documents (CSS Profile)": "প্রয়োজনভিত্তিক সহায়তার নথি (CSS Profile)",
  "Request official SSC transcript": "SSC-এর অফিসিয়াল ট্রান্সক্রিপ্ট সংগ্রহ",
  "urgent": "জরুরি",

  // Action Lab defaults
  "1 diagnostic + 3 targeted blocks": "১টি ডায়াগনস্টিক + ৩টি লক্ষ্যভিত্তিক ব্লক",
  "2 mixed blocks/week": "সপ্তাহে ২টি মিশ্র ব্লক",
  "Two parallel deliverables": "দুটি সমান্তরাল কাজ",
  "One verifiable release": "একটি যাচাইযোগ্য প্রকাশ",
  "Monthly score check": "মাসিক স্কোর যাচাই",
  "Friday score recalculation": "শুক্রবার স্কোর পুনর্হিসাব",
  "The new test date compresses the feedback cycle.": "নতুন পরীক্ষার তারিখ ফিডব্যাকের সময় কমিয়ে দেয়।",
  "Protect evidence quality while test load rises.": "পরীক্ষার চাপ বাড়লেও প্রমাণের মান রক্ষা করুন।",
  "The roadmap needs faster evidence.": "রোডম্যাপের দ্রুত প্রমাণ দরকার।",
  "Moving the SAT target forward makes testing the immediate constraint. Polaris protects the flagship project but reduces parallel work until the next diagnostic.":
    "SAT-এর তারিখ এগিয়ে আসায় পরীক্ষাই এখন প্রধান সীমাবদ্ধতা। Polaris প্রধান প্রকল্পটি রক্ষা করে, তবে পরবর্তী ডায়াগনস্টিক পর্যন্ত সমান্তরাল কাজ কমিয়ে দেয়।",
  "Take a 45-minute diagnostic tonight and tag every mistake by skill.": "আজ রাতে ৪৫ মিনিটের একটি ডায়াগনস্টিক দিন এবং প্রতিটি ভুল দক্ষতা অনুযায়ী চিহ্নিত করুন।",
  "Diagnostic score, error log, and seven days of completed practice.": "ডায়াগনস্টিক স্কোর, ভুলের তালিকা এবং সাত দিনের সম্পন্ন অনুশীলন।",
  "Preview · run with Polaris AI": "প্রিভিউ · Polaris AI দিয়ে চালান",
  "lower": "কম",

  // Passport
  "Passport": "পাসপোর্ট",
  "Demo": "ডেমো",
  "Build your passport": "আপনার পাসপোর্ট তৈরি করুন",
  "This is the demo student's passport. Create an account to attach your own evidence and publish a private link you can send to a teacher or a committee.":
    "এটি ডেমো শিক্ষার্থীর পাসপোর্ট। নিজের প্রমাণ যুক্ত করতে এবং শিক্ষক বা কমিটিকে পাঠানোর মতো ব্যক্তিগত লিংক প্রকাশ করতে একটি অ্যাকাউন্ট খুলুন।",
  "One page you can send to a teacher, a consultant or a committee. Each claim sits next to the artifact that proves it - and the ones with nothing behind them are shown, not hidden.":
    "এমন একটি পাতা যা আপনি শিক্ষক, পরামর্শদাতা বা কমিটিকে পাঠাতে পারেন। প্রতিটি দাবির পাশে তার প্রমাণ থাকে-আর যেগুলোর প্রমাণ নেই সেগুলোও দেখানো হয়, লুকানো হয় না।",
  "Attested by Polaris": "Polaris কর্তৃক প্রত্যয়িত",
  "See all achievements": "সব অর্জন দেখুন",
  "Earned automatically from work you completed. These appear on your public passport in their own section — you cannot edit them, which is what makes them worth something to a reader.":
    "আপনার সম্পন্ন কাজ থেকে স্বয়ংক্রিয়ভাবে অর্জিত। এগুলো আপনার পাবলিক পাসপোর্টে আলাদা অংশে দেখায়-আপনি এগুলো সম্পাদনা করতে পারেন না, আর সে কারণেই পাঠকের কাছে এগুলোর মূল্য আছে।",
  "No artifact yet": "এখনও কোনো প্রমাণ নেই",
  "HSC GPA 3.80": "HSC GPA ৩.৮০",
  "SAT 1320": "SAT ১৩২০",
  "IELTS Academic 6.5": "IELTS Academic ৬.৫",
  "Building a flagship computer science project (in progress)": "একটি প্রধান কম্পিউটার বিজ্ঞান প্রকল্প তৈরি করছি (চলমান)",
  "Transcript": "ট্রান্সক্রিপ্ট",
  "Score report": "স্কোর রিপোর্ট",
  "Test report form": "টেস্ট রিপোর্ট ফর্ম",
  "Repository": "রিপোজিটরি",
  "evidenced ·": "প্রমাণিত ·",
  "% coverage": "% কভারেজ",
  "Your passport is unpublished, so nothing here is visible to anyone yet.": "আপনার পাসপোর্ট প্রকাশিত নয়, তাই এখানের কিছুই এখনও কেউ দেখতে পায় না।",
  "Open your passport": "আপনার পাসপোর্ট খুলুন",
  "On your passport": "আপনার পাসপোর্টে",

  // Achievements
  "What you have earned": "আপনি যা অর্জন করেছেন",
  "Points measure the effort you put in this week. Achievements are what Polaris can attest to on your behalf - and they go on your passport, where a recommender will read them.":
    "পয়েন্ট এই সপ্তাহে আপনার পরিশ্রম মাপে। অর্জন হলো যা Polaris আপনার পক্ষে প্রত্যয়ন করতে পারে-এবং সেগুলো আপনার পাসপোর্টে যায়, যেখানে সুপারিশকারী সেগুলো পড়বেন।",
  "Achievements appear on your public passport in their own section, separate from the claims you write yourself. The distinction is deliberate: your claims are backed by artifacts you link, and these are backed by Polaris's own record of what you did.":
    "অর্জনগুলো আপনার পাবলিক পাসপোর্টে নিজের লেখা দাবিগুলো থেকে আলাদা অংশে দেখায়। এই পার্থক্য ইচ্ছাকৃত: আপনার দাবির পেছনে থাকে আপনার যুক্ত করা প্রমাণ, আর এগুলোর পেছনে থাকে আপনি কী করেছেন তার Polaris-এর নিজস্ব রেকর্ড।",
  "Each one states a countable fact about work you actually did, with what it does not prove written next to it. That is what makes it worth putting in front of someone.":
    "প্রতিটি অর্জন আপনার আসলে করা কাজের একটি গণনাযোগ্য তথ্য বলে, আর পাশে লেখা থাকে এটি কী প্রমাণ করে না। এ কারণেই এগুলো কারও সামনে রাখার মতো।",
  "Level": "লেভেল",
  "Open water": "খোলা জল",
  "Coins": "কয়েন",
  "Evidence achievements": "প্রমাণভিত্তিক অর্জন",
  "Not yet struck": "এখনও অর্জিত হয়নি",
  "Still to earn": "এখনও অর্জন বাকি",
  "Foundation": "ভিত্তি",
  "Streak freeze": "ধারাবাহিকতা ফ্রিজ",
  "Banks one more freeze. A missed day spends it instead of resetting your streak.": "আরেকটি ফ্রিজ জমা রাখে। কোনো দিন বাদ গেলে ধারাবাহিকতা শূন্য না হয়ে এটি খরচ হয়।",
  "Changes the accent on your public passport - the page a recommender opens.": "আপনার পাবলিক পাসপোর্টের রং বদলায়-যে পাতাটি সুপারিশকারী খোলেন।",
  "Oxblood passport": "অক্সব্লাড পাসপোর্ট",
  "Verdigris passport": "ভার্ডিগ্রিস পাসপোর্ট",
  "Indigo passport": "ইন্ডিগো পাসপোর্ট",
  "You need 11 more coins.": "আপনার আরও ১১টি কয়েন দরকার।",
  "One coin per 25 points, earned automatically. Coins never buy a feature you would otherwise pay for, and never buy an achievement — only a missed day back, or how your passport looks.":
    "প্রতি ২৫ পয়েন্টে একটি কয়েন, স্বয়ংক্রিয়ভাবে অর্জিত। কয়েন দিয়ে কখনও পেইড ফিচার বা অর্জন কেনা যায় না-শুধু বাদ পড়া একটি দিন ফেরত পাওয়া, বা পাসপোর্ট দেখতে কেমন হবে তা।",
  "Your weekly target": "আপনার সাপ্তাহিক লক্ষ্য",
  "You set this, not us. Today has earned": "এটি আপনি ঠিক করেন, আমরা নই। আজ অর্জিত হয়েছে",
  "Completed 10 practice exam sections under timed conditions": "সময়বদ্ধ পরিবেশে ১০টি অনুশীলন পরীক্ষার সেকশন সম্পন্ন",
  "Completed 25 milestones on a structured study roadmap": "কাঠামোবদ্ধ পড়াশোনার রোডম্যাপে ২৫টি মাইলস্টোন সম্পন্ন",
  "Completed 40 practice exam sections under timed conditions": "সময়বদ্ধ পরিবেশে ৪০টি অনুশীলন পরীক্ষার সেকশন সম্পন্ন",
  "Completed 50 planned study tasks": "৫০টি পরিকল্পিত পড়ার কাজ সম্পন্ন",
  "Logged 15 pieces of evidence against a study plan": "পড়ার পরিকল্পনায় ১৫টি প্রমাণ যুক্ত",
  "Logged 8 practice results against a study plan": "পড়ার পরিকল্পনায় ৮টি অনুশীলনের ফল যুক্ত",
  "Published 5 passport claims, each backed by a linked artifact": "৫টি পাসপোর্ট দাবি প্রকাশ, প্রতিটির সঙ্গে প্রমাণের লিংক",
  "Revised the study plan 5 times in response to results": "ফলের ভিত্তিতে পড়ার পরিকল্পনা ৫ বার সংশোধন",
  "Sat 3 complete full-length practice examinations end to end": "৩টি পূর্ণদৈর্ঘ্য অনুশীলন পরীক্ষা শুরু থেকে শেষ পর্যন্ত দেওয়া",
  "Studied on 100 consecutive days": "টানা ১০০ দিন পড়াশোনা",
  "Studied on 30 consecutive days": "টানা ৩০ দিন পড়াশোনা",
  "Ten separate sections started and submitted inside their time limit in Polaris.": "Polaris-এ ১০টি আলাদা সেকশন শুরু করে সময়ের মধ্যে জমা দেওয়া হয়েছে।",
  "Fifteen separate artifacts or results attached to specific roadmap milestones.": "নির্দিষ্ট রোডম্যাপ মাইলস্টোনে ১৫টি আলাদা প্রমাণ বা ফল যুক্ত করা হয়েছে।",
  "Eight practice results recorded and used to update the plan.": "৮টি অনুশীলনের ফল লিপিবদ্ধ করে পরিকল্পনা হালনাগাদে ব্যবহার করা হয়েছে।",
  "Three exams carried through every stage to submission, without abandoning the session.": "৩টি পরীক্ষা মাঝপথে না থেমে প্রতিটি ধাপ পেরিয়ে জমা দেওয়া হয়েছে।",
  "points": "পয়েন্ট",
  "points earned": "পয়েন্ট অর্জিত",
  "earned": "অর্জিত",
  "earned all time": "সর্বমোট অর্জিত",
  "daily maximum": "দৈনিক সর্বোচ্চ",
  "to the next level": "পরবর্তী লেভেল পর্যন্ত",
  "points to the next coin ·": "পয়েন্ট পরবর্তী কয়েন পর্যন্ত ·",
  "still available today.": "আজ এখনও পাওয়া যাবে।",

  // Benchmarks
  "Benchmarks": "মানদণ্ড",
  "Where you stand": "আপনি কোথায় আছেন",
  "Compared with anonymised students targeting the same tier. Distributions and percentiles only - never individual students, and never a cohort small enough to identify one.":
    "একই স্তর লক্ষ্য করা বেনামী শিক্ষার্থীদের সঙ্গে তুলনা। শুধু বণ্টন ও পার্সেন্টাইল-কখনও কোনো একক শিক্ষার্থী নয়, আর এত ছোট দলও নয় যাতে কাউকে চেনা যায়।",
  "Sample cohort": "নমুনা দল",
  "With an account you can compare against students from your own country.": "অ্যাকাউন্ট থাকলে নিজের দেশের শিক্ষার্থীদের সঙ্গে তুলনা করতে পারবেন।",
  "GPA (4.0 scale)": "GPA (৪.০ স্কেল)",
  "Test percentile": "টেস্ট পার্সেন্টাইল",
  "Activity count": "কার্যক্রমের সংখ্যা",
  "Research signal": "গবেষণার সংকেত",
  "Middle half of the cohort sits between": "দলের মাঝের অর্ধেক রয়েছে এর মধ্যে:",
  "and": "ও",
  ". Your own profile is included. Percentiles are computed on the same GPA and test basis the acceptance model uses, so the two agree.":
    "। আপনার নিজের প্রোফাইলও অন্তর্ভুক্ত। পার্সেন্টাইল সেই একই GPA ও টেস্টের ভিত্তিতে হিসাব করা হয় যা ভর্তির মডেল ব্যবহার করে, তাই দুটো মিলে যায়।",
  "profiles targeting": "প্রোফাইল, লক্ষ্য:",
  "across": "জুড়ে",
  "Based on": "ভিত্তি:",

  // Affordability
  "Money": "অর্থ",
  "Affordability": "সামর্থ্য",
  "Can you actually afford it?": "আপনি কি আসলেই খরচ বহন করতে পারবেন?",
  "Living costs come from official visa and maintenance requirements. Tuition is a published-range estimate and is labelled as one.":
    "জীবনযাত্রার খরচ নেওয়া হয়েছে অফিসিয়াল ভিসা ও আর্থিক প্রমাণের শর্ত থেকে। টিউশন প্রকাশিত পরিসরের একটি আনুমানিক হিসাব, এবং সেভাবেই চিহ্নিত।",
  "University tier": "বিশ্ববিদ্যালয়ের স্তর",
  "Top 200": "শীর্ষ ২০০",
  "Your budget": "আপনার বাজেট",
  "Where the money goes": "টাকা কোথায় যায়",
  "Net cost per year": "বছরে নিট খরচ",
  "per year": "প্রতি বছর",
  "Living costs": "জীবনযাত্রার খরচ",
  "Funding gap": "অর্থায়নের ঘাটতি",
  "Awards that would close the gap": "যে বৃত্তিগুলো ঘাটতি পূরণ করতে পারে",
  "The modelled cost exceeds your budget. Close it before this school goes on the list.": "আনুমানিক খরচ আপনার বাজেটের চেয়ে বেশি। এই বিশ্ববিদ্যালয়কে তালিকায় রাখার আগে ঘাটতিটি পূরণ করুন।",
  "Applied to tuition only. Maintenance requirements are rarely waived.": "শুধু টিউশনে প্রযোজ্য। জীবনযাত্রার আর্থিক প্রমাণের শর্ত খুব কমই মওকুফ হয়।",
  "Award value is not published as a figure - check the official page before counting on it.": "বৃত্তির অঙ্ক নির্দিষ্টভাবে প্রকাশিত নয়-এর ওপর ভরসা করার আগে অফিসিয়াল পাতা দেখুন।",
  "Midpoint of published Cost of Attendance ranges.": "প্রকাশিত মোট খরচের (Cost of Attendance) পরিসরের মাঝামাঝি।",
  "for this tier - confirm against the university's own fee page.": "এই স্তরের জন্য-বিশ্ববিদ্যালয়ের নিজস্ব ফি পাতায় নিশ্চিত করুন।",
  "over the full programme. The awards below are ranked by how much of it they would close.": "পুরো প্রোগ্রামজুড়ে। নিচের বৃত্তিগুলো সাজানো হয়েছে কে কতটা পূরণ করবে সে অনুযায়ী।",
  ". Tuition ranges from": "। টিউশনের পরিসর",
  "Converted at rates reviewed": "পর্যালোচিত হারে রূপান্তরিত",
  "BD eligible": "বাংলাদেশিদের জন্য প্রযোজ্য",
  "Full demonstrated need": "প্রমাণিত প্রয়োজনের পুরোটা",
  "Unstated": "উল্লেখ নেই",
  "Official page ↗": "অফিসিয়াল পাতা ↗",
  "Tuition + stipend": "টিউশন + ভাতা",
  "Tuition + monthly stipend + Korean language training": "টিউশন + মাসিক ভাতা + কোরিয়ান ভাষা প্রশিক্ষণ",
  "Undergrad ~Sep–Oct · Grad ~Feb–Mar": "স্নাতক ~সেপ্টেম্বর–অক্টোবর · স্নাতকোত্তর ~ফেব্রুয়ারি–মার্চ",
  "With admission app · Nov–Mar": "ভর্তির আবেদনের সঙ্গে · নভেম্বর–মার্চ",

  // Partners
  "Live student offer radar": "শিক্ষার্থী অফারের লাইভ রাডার",
  "Polaris AI + live web": "Polaris AI + লাইভ ওয়েব",
  "Refresh offers with Polaris": "Polaris দিয়ে অফার হালনাগাদ করুন",
  "Check live official sources for new student benefits matched to this roadmap.": "এই রোডম্যাপের সঙ্গে মেলে এমন নতুন শিক্ষার্থী-সুবিধা খুঁজতে লাইভ অফিসিয়াল উৎস দেখুন।",

  // Universities
  "Personal note": "ব্যক্তিগত নোট",
  "Regular Decision": "নিয়মিত সিদ্ধান্ত",
  "Regular Action": "নিয়মিত আবেদন",
  "Early ~Sep · Regular ~Jan": "আগাম ~সেপ্টেম্বর · নিয়মিত ~জানুয়ারি",
  "University CoA pages": "বিশ্ববিদ্যালয়ের মোট খরচের পাতা",

  // Billing
  "Payments run through SSLCommerz.": "পেমেন্ট SSLCommerz-এর মাধ্যমে সম্পন্ন হয়।",
  "AI Strategist chat": "AI স্ট্র্যাটেজিস্ট চ্যাট",
  "Choosing a plan opens the hosted gateway, where card, bKash, Nagad and Rocket are all available. Your plan activates when SSLCommerz confirms the payment to us directly - not when the browser returns - so a closed tab or a dropped connection never costs you the upgrade. Whether the gateway is in sandbox or live mode is set by the deployment.":
    "প্ল্যান বেছে নিলে হোস্টেড পেমেন্ট গেটওয়ে খোলে, যেখানে কার্ড, bKash, Nagad ও Rocket সবই আছে। SSLCommerz সরাসরি আমাদের পেমেন্ট নিশ্চিত করলেই আপনার প্ল্যান চালু হয়-ব্রাউজার ফিরে আসার সময় নয়-তাই ট্যাব বন্ধ হলে বা সংযোগ বিচ্ছিন্ন হলেও আপগ্রেড হারাবেন না। গেটওয়েটি স্যান্ডবক্স না লাইভ মোডে চলবে তা ডিপ্লয়মেন্ট ঠিক করে।",
};
