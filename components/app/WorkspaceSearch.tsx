"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { KBD } from "./ui";
import { cn } from "@/lib/cn";

type Lang = "en" | "bn";

const ITEMS = [
  { id: "roadmap", en: "Roadmap", bn: "রোডম্যাপ", keywords: "plan milestones missions goal", icon: "⌁" },
  { id: "strategist", en: "Strategist", bn: "স্ট্র্যাটেজিস্ট", keywords: "chat polaris ai advice research", icon: "✦" },
  { id: "deadlines", en: "Deadlines", bn: "সময়সীমা", keywords: "calendar application exam", icon: "◫" },
  { id: "universities", en: "Universities", bn: "বিশ্ববিদ্যালয়", keywords: "college fit shortlist compare", icon: "◇" },
  { id: "resources", en: "Resources", bn: "রিসোর্স", keywords: "scholarship costs guides cases", icon: "□" },
  { id: "action-lab", en: "Action Lab", bn: "অ্যাকশন ল্যাব", keywords: "mock IELTS SAT routine video notes essay", icon: "△" },
  { id: "family", en: "Family and partners", bn: "পরিবার ও পার্টনার", keywords: "invite monitor digest share", icon: "○" },
  { id: "settings", en: "Settings", bn: "সেটিংস", keywords: "profile api key language account", icon: "⚙" },
] as const;

export function WorkspaceSearch({ basePath, lang }: { basePath: string; lang: Lang }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  /**
   * The app sidebar leaves the top bar less room than the viewport breakpoints
   * imply. Keep search compact until the full field and every account action
   * can coexist without either control collapsing.
   */
  const [mobileOpen, setMobileOpen] = useState(false);
  // Expanding the compact field should put the caret in it, including when
  // the global keyboard shortcut opens search.
  useEffect(() => {
    const openSearch = () => setMobileOpen(true);
    window.addEventListener("polaris:openSearch", openSearch);
    return () => window.removeEventListener("polaris:openSearch", openSearch);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    // Show the results as soon as the field opens, rather than relying on
    // the focus event (which the browser skips when the window is inactive).
    setOpen(true);
    document.getElementById("top-search")?.focus();
  }, [mobileOpen]);

  // A press anywhere outside the search closes it. This used to be a
  // full-screen "fixed" button, but the top bar's backdrop blur makes it the
  // containing block for fixed children, so that layer only covered the bar
  // and clicks on the page below never reached it.
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open && !mobileOpen) return;
    const onPointer = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
        setMobileOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setOpen(false); setMobileOpen(false); }
    };
    // Capture phase: page widgets (the roadmap canvas, drag areas) stop
    // their own pointer events from bubbling, which hid the press from us.
    document.addEventListener("pointerdown", onPointer, true);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onPointer, true);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open, mobileOpen]);

  const normalized = query.trim().toLowerCase();
  const results = useMemo(() => {
    if (!normalized) return ITEMS.slice(0, 5);
    return ITEMS.filter((item) => `${item.en} ${item.bn} ${item.keywords}`.toLowerCase().includes(normalized)).slice(0, 7);
  }, [normalized]);

  const go = (id: string) => {
    setOpen(false);
    setMobileOpen(false);
    setQuery("");
    router.push(`${basePath}/${id}`.replace(/\/+/g, "/"));
  };

  return (
    <div
      ref={rootRef}
      className={cn(
        "workspace-search relative min-w-0",
        mobileOpen ? "workspace-search-open absolute inset-x-3 z-40" : "shrink-0",
      )}
    >
      {/* Compact trigger while the complete search field would crowd the bar. */}
      {!mobileOpen && (
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label={lang === "bn" ? "খুঁজুন" : "Search"}
          className="workspace-search-trigger h-9 w-9 inline-flex items-center justify-center rounded-lg bg-white/[0.06] ring-1 ring-inset ring-white/[0.10] text-paper/70 hover:bg-white/[0.10] transition-all"
        >
          <SearchGlyph />
        </button>
      )}

      <label className={cn(
        "h-9 min-w-0 items-center gap-2 overflow-hidden rounded-xl bg-white/[0.06] px-3 text-paper/70 ring-1 ring-inset ring-white/[0.10] transition-all focus-within:bg-white/[0.09] focus-within:ring-polaris-400/70 focus-within:shadow-[0_0_0_3px_rgba(196,125,78,0.16),0_4px_16px_-6px_rgba(196,125,78,0.25)]",
        mobileOpen ? "flex" : "workspace-search-field hidden",
      )}>
        <SearchGlyph />
        <input
          id="top-search"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(event) => { setQuery(event.target.value); setOpen(true); }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && results[0]) { event.preventDefault(); go(results[0].id); }
            if (event.key === "Escape") { setOpen(false); setMobileOpen(false); }
          }}
          placeholder={lang === "bn" ? "খুঁজুন বা খুলুন…" : "Search or open…"}
          className="min-w-0 flex-1 bg-transparent text-[13px] text-paper outline-none placeholder:text-paper/40"
        />
        {mobileOpen ? (
          <button
            type="button"
            onClick={() => { setOpen(false); setMobileOpen(false); setQuery(""); }}
            aria-label={lang === "bn" ? "খোঁজা বন্ধ করুন" : "Close search"}
            className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-paper/60 transition-colors hover:bg-white/[0.08] hover:text-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-polaris-400/60"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        ) : (
          <span className="workspace-search-kbd hidden shrink-0 md:inline-flex"><KBD>⌘K</KBD></span>
        )}
      </label>
      <AnimatePresence>
        {open && (
          <>
            <motion.div initial={{ opacity: 0, y: -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.98 }} className="absolute left-0 right-0 top-11 z-40 overflow-hidden rounded-2xl border border-white/[0.10] bg-[#1d1512]/95 p-2 shadow-2xl backdrop-blur-xl">
              <div className="px-2 pb-1.5 pt-1 text-[9px] font-semibold uppercase tracking-[0.2em] text-paper/40">{lang === "bn" ? "কর্মক্ষেত্রের ফলাফল" : "Workspace results"}</div>
              {results.map((item, index) => (
                <button key={item.id} onClick={() => go(item.id)} className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-white/[0.08]", index === 0 && normalized && "bg-white/[0.05]")}>
                  <span className="grid h-7 w-7 place-items-center rounded-lg bg-polaris-400/10 text-polaris-200">{item.icon}</span>
                  <span className="min-w-0 flex-1"><span className="block text-[12px] font-semibold text-paper">{lang === "bn" ? item.bn : item.en}</span><span className="mt-0.5 block truncate text-[9.5px] text-paper/40">{item.keywords}</span></span>
                  <span className="text-[10px] text-paper/35">↵</span>
                </button>
              ))}
              {results.length === 0 && <div className="px-3 py-8 text-center text-[11.5px] text-paper/50">{lang === "bn" ? "কোনো কর্মক্ষেত্রের ফল পাওয়া যায়নি" : "No workspace result found"}</div>}
              {normalized && <button onClick={() => { setOpen(false); window.dispatchEvent(new CustomEvent("polaris:strategist-draft", { detail: { draft: query } })); }} className="mt-1 flex w-full items-center gap-3 rounded-xl border border-polaris-400/20 bg-polaris-400/[0.08] px-3 py-2.5 text-left text-[11.5px] font-semibold text-polaris-100"><span>✦</span>{lang === "bn" ? `Polaris-কে জিজ্ঞেস করুন: “${query}”` : `Ask Polaris: “${query}”`}</button>}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function SearchGlyph() {
  return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>;
}
