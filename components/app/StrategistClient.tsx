"use client";

/**
 * Full-page Strategist (AgentView).
 *
 * Replaces the previous duplicate-of-the-right-rail layout. On /strategist
 * THIS is the only chat surface - the right-rail AgentChat hides itself
 * when the route is /strategist (see AgentChat.tsx).
 *
 * Feature parity with the right-rail chat:
 *   ? Gemma 4-only model status and thinking-depth control.
 *   • Mode pills (General / Research / Study / Coding).
 *   • Web-search thinking indicator.
 *   • Web sources rendered as clickable chips.
 *   • Routing reason shown post-stream.
 *   • Real /api/strategist SSE - same backend as the right rail.
 *
 * Layout:
 *   ┌──── chat canvas ────────┬── context strip ──┐
 *   │  hero + chat            │ student card      │
 *   │                         │ gap engine        │
 *   │                         │ tools             │
 *   └─────────────────────────┴───────────────────┘
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { gemmaHeaders, getBrowserKnowledgeNotes } from "@/lib/gemma/browser-key";
import type { StrategistChunk } from "@/lib/strategist/schemas";
import { Card, Pill, Tag, Avatar, Icon } from "./ui";
import { useLiveAvatar } from "@/lib/avatars/live";
import { QuotaModal, readErrorMessage, resetHintFrom, type QuotaState } from "./QuotaModal";
import { roadmapStore, strategistContextPayload } from "@/lib/roadmap/store";
import { ChatComposer, ChatTurn, PolarisGlyph, SpeedPicker, ThinkingRow } from "./strategist/chat-ui";
import { ChatHistoryRail } from "./ChatHistoryRail";
import type { CmpRouteMode } from "./CompactModelPicker";
import { cn } from "@/lib/cn";
import {
  appendDemoStrategistMessage,
  createDemoStrategistThread,
  ensureDemoStrategistThread,
  getDemoStrategistThread,
  recentTurns,
  selectDemoStrategistThread,
} from "@/lib/demo/strategist-history";

type Tier = "free" | "paid" | "local";
type Mode = "general" | "research" | "study" | "coding";

type ProviderInfo = {
  id: string;
  name: string;
  defaultTier: Tier;
  configured: boolean;
  models: Array<{ id: string; label: string; tier: Tier; legacy?: boolean }>;
};

type ModelChoice = { providerId: string; modelId: string } | "auto";
const DEMO_PROVIDERS: ProviderInfo[] = [{ id: "gemma", name: "Polaris", defaultTier: "free", configured: true, models: [
  { id: "gemma-4-26b-a4b-it", label: "Polaris AI", tier: "free" },
  { id: "gemma-4-31b-it", label: "Polaris AI Advanced", tier: "free" },
] }];

type WebSource = { label: string; uri: string; kind: "kb" | "case" | "web" | "profile" | "roadmap" };
type Msg = {
  id: string;
  role: "user" | "agent";
  text: string;
  sources: WebSource[];
  gap?: boolean;
};

export type GapRow = { signal: string; you: string; reference?: string; admit?: string; move: string };
type CtxRow = { k: string; v: string };

const SUGGESTIONS = [
  "Plan my week",
  "Why is my probability where it is?",
  "What am I missing vs. admits?",
  "Re-run my probability",
  "Find a recommender outside school",
];

const MODES: Array<{ id: Mode; label: string; desc: string }> = [
  { id: "general",  label: "General",  desc: "Balanced co-pilot" },
  { id: "research", label: "Research", desc: "Cited, cross-checked sources" },
  { id: "study",    label: "Study",    desc: "Step-by-step explainer" },
  { id: "coding",   label: "Coding",   desc: "Code-first" },
];

const MODEL_KEY = "polaris.strategist.model";
const MODE_KEY = "polaris.strategist.mode";
const PAID_KEY = "polaris.strategist.allowPaid";
const OFFLINE_KEY = "polaris.strategist.offline";
const ROUTE_MODE_KEY = "polaris.strategist.routeMode";
/** Shared with the right-rail AgentChat - both surfaces use one thread. */
const ACTIVE_THREAD_KEY = "polaris.chat.activeThread";
/** One-shot draft handoff (e.g. "Ask Strategist for help" on a weekly task). */
const DRAFT_KEY = "polaris.strategist.draft";

export function StrategistClient({
  studentName, initials, avatarUrl, grade, contextRows, gapRows, eyebrow, benchmarkNote, demo = false,
}: {
  studentName: string;
  initials: string;
  /** The student's picture as the server knows it; live changes win. */
  avatarUrl?: string;
  grade: string;
  contextRows: CtxRow[];
  gapRows: GapRow[];
  eyebrow: string;
  benchmarkNote?: string;
  demo?: boolean;
}) {
  /* ─── core chat state ─── */
  const [messages, setMessages] = useState<Msg[]>([
    {
      id: "seed",
      role: "agent",
      text: `I'm grounded in your profile, your roadmap, your saved memories, and the live web. Here's how your profile compares to admits - ask me to turn any gap into a plan.`,
      sources: [],
      gap: true,
    },
  ]);
  // Read when sending, so the request carries the turns before this question.
  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [thinking, setThinking] = useState<string | null>(null);
  const [routeInfo, setRouteInfo] = useState<{ provider: string; model: string; reason: string } | null>(null);
  const [quota, setQuota] = useState<QuotaState | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  /* ─── provider + mode state ─── */
  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [model, setModel] = useState<ModelChoice>("auto");
  const [mode, setMode] = useState<Mode>("general");
  const [routeMode, setRouteMode] = useState<CmpRouteMode>("balanced");
  const [allowPaid, setAllowPaid] = useState(false);
  const [offline, setOffline] = useState(false);
  // Guards the server write-through: skip until the saved pref has loaded.
  const prefLoadedRef = useRef(false);

  /* ─── Responsive breakpoint (drives the grid template) ─── */
  const [bp, setBp] = useState<"mobile" | "tablet" | "desktop">("desktop");
  const [mobileChatsOpen, setMobileChatsOpen] = useState(false);
  useEffect(() => {
    const mdQ = window.matchMedia("(min-width: 768px)");
    const xlQ = window.matchMedia("(min-width: 1280px)");
    const update = () => setBp(xlQ.matches ? "desktop" : mdQ.matches ? "tablet" : "mobile");
    update();
    mdQ.addEventListener("change", update);
    xlQ.addEventListener("change", update);
    return () => { mdQ.removeEventListener("change", update); xlQ.removeEventListener("change", update); };
  }, []);

  /* ─── Chat history state ─── */
  // Null until the shared active thread is restored below; in the demo a null
  // id already resolves to the active thread.
  const [threadId, setThreadId] = useState<string | null>(null);
  // The first sync run happens before the restore lands; writing then would
  // overwrite the shared key (and point the side chat at the wrong thread).
  const restoredRef = useRef(false);
  // Messages of every conversation opened in this visit, so switching back
  // is instant; the server copy still refreshes in the background.
  const threadCache = useRef(new Map<string, Msg[]>());
  // A conversation this page just created already has its messages on
  // screen (and a reply streaming into them): never reload it over them.
  const ownThreadRef = useRef<string | null>(null);
  // The reply in flight, so switching conversation can stop it cleanly.
  const inflight = useRef<AbortController | null>(null);
  const [threadLoading, setThreadLoading] = useState(false);

  // Restore the thread shared with the right-rail chat, and pick up any
  // one-shot draft handed off from a weekly task ("Ask Strategist for help").
  useEffect(() => {
    try {
      const tid = localStorage.getItem(ACTIVE_THREAD_KEY) || (demo ? getDemoStrategistThread()?.id ?? null : null);
      if (tid) setThreadId(tid);
      const draft = localStorage.getItem(DRAFT_KEY);
      if (draft) {
        setInput(draft);
        localStorage.removeItem(DRAFT_KEY);
      }
    } catch { /* ignore */ }
  }, [demo]);

  // Keep the shared key in sync so the right-rail picks up this conversation.
  useEffect(() => {
    if (!restoredRef.current) {
      restoredRef.current = true;
      return;
    }
    try {
      if (threadId) {
        localStorage.setItem(ACTIVE_THREAD_KEY, threadId);
        if (demo) selectDemoStrategistThread(threadId);
      } else localStorage.removeItem(ACTIVE_THREAD_KEY);
    } catch { /* ignore */ }
  }, [threadId, demo]);
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [threadsReloadKey, setThreadsReloadKey] = useState(0);
  const [railWidth, setRailWidth] = useState(260);
  const [resizingRail, setResizingRail] = useState(false);

  // Hydrate the persisted rail width / collapsed state.
  useEffect(() => {
    try {
      const w = parseInt(localStorage.getItem("polaris.chatRail.width") ?? "", 10);
      if (Number.isFinite(w) && w >= 100 && w <= 600) setRailWidth(w);
      const c = localStorage.getItem("polaris.chatRail.collapsed");
      if (c === "true") setRailCollapsed(true);
    } catch { /* ignore */ }
  }, []);

  // Clamp + persist on every width change.
  const setRailWidthClamped = useCallback((px: number) => {
    // Below 140px → snap to collapsed.
    if (px < 140) {
      setRailCollapsed(true);
      try { localStorage.setItem("polaris.chatRail.collapsed", "true"); } catch { /* ignore */ }
      return;
    }
    const next = Math.max(180, Math.min(560, px));
    setRailCollapsed(false);
    setRailWidth(next);
    try {
      localStorage.setItem("polaris.chatRail.collapsed", "false");
      localStorage.setItem("polaris.chatRail.width", String(next));
    } catch { /* ignore */ }
  }, []);

  function toggleRailCollapsed() {
    const next = !railCollapsed;
    setRailCollapsed(next);
    try { localStorage.setItem("polaris.chatRail.collapsed", String(next)); } catch { /* ignore */ }
  }

  // Hydrate persisted picker state (shared with right-rail): localStorage
  // first for instant boot, then the server-saved preference wins.
  useEffect(() => {
    try {
      const m = localStorage.getItem(MODEL_KEY);
      if (m === "auto" || m === null) setModel("auto");
      else setModel(JSON.parse(m) as ModelChoice);
      const md = localStorage.getItem(MODE_KEY) as Mode | null;
      if (md && MODES.some((x) => x.id === md)) setMode(md);
      const rm = localStorage.getItem(ROUTE_MODE_KEY) as CmpRouteMode | null;
      if (rm && ["fast", "balanced", "advanced", "reasoning"].includes(rm)) setRouteMode(rm);
      setAllowPaid(localStorage.getItem(PAID_KEY) === "true");
      setOffline(localStorage.getItem(OFFLINE_KEY) === "true");
    } catch { /* ignore */ }

    let cancelled = false;
    if (demo) {
      prefLoadedRef.current = true;
      setProviders(DEMO_PROVIDERS);
      setModel("auto");
      return () => { cancelled = true; };
    }
    fetch("/api/account/model-pref", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled) return;
        const pref = d?.pref;
        if (pref) {
          setModel(pref.choice === "auto" ? "auto" : (pref.choice as ModelChoice));
          setRouteMode(pref.mode as CmpRouteMode);
          setAllowPaid(!!pref.allowPaid);
          setOffline(!!pref.offline);
        }
      })
      .catch(() => { /* local state stands */ })
      .finally(() => { if (!cancelled) prefLoadedRef.current = true; });
    return () => { cancelled = true; };
  }, [demo]);
  useEffect(() => { localStorage.setItem(MODEL_KEY, model === "auto" ? "auto" : JSON.stringify(model)); }, [model]);
  useEffect(() => { localStorage.setItem(MODE_KEY, mode); }, [mode]);
  useEffect(() => { localStorage.setItem(ROUTE_MODE_KEY, routeMode); }, [routeMode]);
  useEffect(() => { localStorage.setItem(PAID_KEY, String(allowPaid)); }, [allowPaid]);
  useEffect(() => { localStorage.setItem(OFFLINE_KEY, String(offline)); }, [offline]);

  // Debounced write-through to the server-saved preference.
  useEffect(() => {
    if (demo || !prefLoadedRef.current) return;
    const t = setTimeout(() => {
      void fetch("/api/account/model-pref", {
        method: "PUT",
        headers: { "content-type": "application/json", ...gemmaHeaders() },
        body: JSON.stringify({
          choice: model === "auto" ? "auto" : model,
          mode: routeMode,
          allowPaid,
          offline,
        }),
      }).catch(() => { /* best-effort */ });
    }, 600);
    return () => clearTimeout(t);
  }, [model, routeMode, allowPaid, offline, demo]);

  // Fetch the single server-enforced Gemma 4 provider.
  const refreshProviders = useCallback(async () => {
    if (demo) { setProviders(DEMO_PROVIDERS); return; }
    try {
      const r = await fetch("/api/providers", { cache: "no-store" });
      if (!r.ok) return;
      const data = await r.json();
      if (data?.providers) setProviders(data.providers as ProviderInfo[]);
    } catch { /* ignore */ }
  }, [demo]);

  useEffect(() => { void refreshProviders(); }, [refreshProviders]);

  const availableModels = useMemo(() => {
    const out: Array<{ providerId: string; providerName: string; modelId: string; modelLabel: string; tier: Tier; legacy: boolean }> = [];
    for (const p of providers) {
      if (!p.configured) continue;
      for (const m of p.models) {
        if (offline && m.tier !== "local") continue;
        if (!allowPaid && m.tier === "paid") continue;
        out.push({
          providerId: p.id,
          providerName: p.name,
          modelId: m.id,
          modelLabel: m.label,
          tier: m.tier,
          legacy: !!m.legacy,
        });
      }
    }
    return out;
  }, [providers, offline, allowPaid]);

  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [messages, streaming]);

  /* ─── Thread persistence ─── */

  // Load messages when threadId changes.
  useEffect(() => {
    if (demo) {
      const thread = getDemoStrategistThread(threadId);
      if (!thread || thread.messages.length === 0) {
        setMessages([{
          id: "seed",
          role: "agent",
          text: `I'm grounded in your profile, your roadmap, your saved memories, and the live web. Ask me to turn any gap into a plan.`,
          sources: [],
          gap: true,
        }]);
        return;
      }
      setMessages(thread.messages.map((message) => ({
        id: message.id,
        role: message.role === "user" ? "user" : "agent",
        text: message.text,
        sources: message.sources,
      })));
      return;
    }
    if (!threadId) {
      // Fresh session - reset to seed.
      setMessages([{
        id: "seed",
        role: "agent",
        text: `I'm grounded in your profile, your roadmap, your saved memories, and the live web. Here's how your profile compares to admits - ask me to turn any gap into a plan.`,
        sources: [],
        gap: true,
      }]);
      return;
    }
    if (ownThreadRef.current === threadId) return;
    const cached = threadCache.current.get(threadId);
    if (cached) setMessages(cached);
    setThreadLoading(!cached);
    let cancelled = false;
    fetch(`/api/chat/threads/${threadId}/messages`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled) return;
        setThreadLoading(false);
        if (!d?.messages) return;
        const loaded: Msg[] = d.messages.map((m: { id: string; role: "user" | "assistant"; text: string; sources?: WebSource[] }) => ({
          id: m.id,
          role: m.role === "user" ? "user" : "agent",
          text: m.text,
          sources: m.sources ?? [],
        }));
        if (loaded.length) {
          threadCache.current.set(threadId, loaded);
          setMessages(loaded);
        } else if (!cached) {
          setMessages([{ id: "seed", role: "agent", text: "", sources: [], gap: true }]);
        }
      })
      .catch(() => { if (!cancelled) setThreadLoading(false); });
    return () => { cancelled = true; };
  }, [threadId, demo]);

  // Remember the open conversation's messages for instant switching back.
  useEffect(() => {
    if (demo || !threadId || !messages.some((m) => m.role === "user")) return;
    threadCache.current.set(threadId, messages);
  }, [messages, threadId, demo]);

  // Open a conversation from the list. A reply still streaming belongs to
  // the conversation it was asked in, so it stops instead of spilling over.
  const openThread = useCallback((id: string) => {
    if (id === threadId) return;
    inflight.current?.abort();
    ownThreadRef.current = null;
    setThreadId(id);
  }, [threadId]);

  // Create or reuse a thread for the current send.
  const ensureThread = useCallback(async (firstUserText: string): Promise<string | null> => {
    if (demo) {
      const thread = ensureDemoStrategistThread(firstUserText, mode, "main");
      setThreadId(thread.id);
      setThreadsReloadKey((key) => key + 1);
      return thread.id;
    }
    if (threadId) return threadId;
    try {
      const title = firstUserText.length > 60 ? firstUserText.slice(0, 57) + "…" : firstUserText;
      const res = await fetch("/api/chat/threads", {
        method: "POST",
        headers: { "content-type": "application/json", ...gemmaHeaders() },
        body: JSON.stringify({ title }),
      });
      if (!res.ok) return null;
      const d = await res.json();
      const id = d?.thread?.id as string | undefined;
      if (id) {
        ownThreadRef.current = id;
        setThreadId(id);
        setThreadsReloadKey((k) => k + 1);
        return id;
      }
    } catch { /* swallow */ }
    return null;
  }, [threadId, demo, mode]);

  // Persist a user or assistant message.
  const persistMessage = useCallback(async (
    tid: string,
    role: "user" | "assistant",
    text: string,
    extras: Partial<{ sources: WebSource[]; providerId: string; modelId: string; mode: Mode }> = {},
  ) => {
    if (demo) {
      appendDemoStrategistMessage(tid, {
        role,
        text,
        sources: extras.sources ?? [],
      }, mode, "main");
      setThreadsReloadKey((key) => key + 1);
      return;
    }
    try {
      await fetch(`/api/chat/threads/${tid}/messages`, {
        method: "POST",
        headers: { "content-type": "application/json", ...gemmaHeaders() },
        body: JSON.stringify({ role, text, ...extras }),
      });
      setThreadsReloadKey((k) => k + 1);
    } catch { /* best-effort */ }
  }, [demo, mode]);

  function startNewChat(nextThreadId?: string) {
    inflight.current?.abort();
    ownThreadRef.current = null;
    setThreadId(nextThreadId ?? null);
    setInput("");
    setStreaming(false);
    setThinking(null);
    setRouteInfo(null);
    setMessages([{
      id: "seed",
      role: "agent",
      text: `I'm grounded in your profile, your roadmap, your saved memories, and the live web. Here's how your profile compares to admits - ask me to turn any gap into a plan.`,
      sources: [],
      gap: true,
    }]);
  }

  // Suppress the layout's <main> scroll so wheel events land on the inner
  // messages scroller. Revert on unmount so other pages still scroll.
  useEffect(() => {
    const main = document.querySelector("main");
    if (!main) return;
    const prevOverflow = main.style.overflow;
    const prevHeight = main.style.height;
    main.style.overflow = "hidden";
    main.style.height = "100%";
    return () => {
      main.style.overflow = prevOverflow;
      main.style.height = prevHeight;
    };
  }, []);

  // Forward wheel events from the hero / non-scrollable areas of the chat
  // column into the messages scroller, so the wheel works anywhere over the
  // middle column - not only when hovering the messages themselves.
  const chatColRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const col = chatColRef.current;
    const scroll = scroller.current;
    if (!col || !scroll) return;
    function onWheel(e: WheelEvent) {
      if (!scroll) return;
      if (e.target instanceof Node && scroll.contains(e.target)) return; // native
      e.preventDefault();
      scroll.scrollBy({ top: e.deltaY, behavior: "auto" });
    }
    col.addEventListener("wheel", onWheel, { passive: false });
    return () => col.removeEventListener("wheel", onWheel);
  }, []);

  const send = useCallback(async (override?: string) => {
    const text = (override ?? input).trim();
    if (!text || streaming) return;
    const userMsg: Msg = { id: crypto.randomUUID(), role: "user", text, sources: [] };
    const placeholder: Msg = { id: crypto.randomUUID(), role: "agent", text: "", sources: [] };
    setMessages((m) => [...m, userMsg, placeholder]);
    setInput("");
    setStreaming(true);
    setThinking(null);
    setRouteInfo(null);

    const controller = new AbortController();
    inflight.current?.abort();
    inflight.current = controller;

    // Ensure a thread exists + persist the user turn (fire-and-forget).
    const tid = await ensureThread(text);
    if (tid) void persistMessage(tid, "user", text, { mode });
    // Keep a local copy of the streamed reply so persistence does not depend
    // on a state update completing inside the async stream/finally path.
    let assistantText = "";
    const assistantSources: WebSource[] = [];

    try {
      if (demo) {
        setThinking(routeMode === "reasoning" || routeMode === "advanced" ? "Thinking it through…" : "Consulting Polaris…");
        const response = await fetch("/api/demo/strategist", {
          method: "POST",
          signal: controller.signal,
          headers: { "content-type": "application/json", ...gemmaHeaders() },
          body: JSON.stringify({ message: text, history: recentTurns(messagesRef.current), section: "strategist", roadmapSummary: JSON.stringify(strategistContextPayload(roadmapStore.get())), knowledgeNotes: getBrowserKnowledgeNotes(), mode, routeMode }),
        });
        if (response.status === 429) {
          setMessages((m) => m.slice(0, -1));
          setQuota({ kind: "plan", topTier: true, resetHint: resetHintFrom(response.headers.get("X-RateLimit-Reset")) });
          return;
        }
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          // Show the server's own reason (busy, over capacity) instead of the
          // generic "disconnected" line the catch below uses for network loss.
          setMessages((items) => patchLast(items, (message) => ({ ...message, text: data?.error || "The Strategist is temporarily unavailable." })));
          return;
        }
        const sources: WebSource[] = (data.sources || []).map((source: { title?: string }) => ({ label: source.title || "Polaris knowledge base", uri: "#", kind: "kb" as const }));
        setMessages((items) => patchLast(items, (message) => ({ ...message, text: data.text, sources })));
        if (tid) void persistMessage(tid, "assistant", data.text, { sources, mode });
        setRouteInfo({ provider: "Polaris AI", model: "Polaris AI", reason: "Competition demo route" });
        return;
      }
      // threadId lets the server load recent turns and resolve follow-up
      // references ("what about the second one?") before retrieval runs.
      const body: Record<string, unknown> = {
        message: text,
        mode,
        routeMode,
        offline,
        allowPaid,
        ...(tid ? { threadId: tid } : {}),
      };
      // Live roadmap context: focused node + recent roadmap events.
      body.roadmapContext = strategistContextPayload(roadmapStore.get());
      if (model === "auto") body.autoSelect = true;
      else body.model = { providerId: model.providerId, modelId: model.modelId };

      const res = await fetch("/api/strategist", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json", ...gemmaHeaders() },
        body: JSON.stringify(body),
      });
      const rem = res.headers.get("X-RateLimit-Remaining");
      if (rem !== null) setRemaining(parseInt(rem, 10));
      if (res.status === 429) {
        setMessages((m) => m.slice(0, -1));
        setQuota({ kind: "plan", resetHint: resetHintFrom(res.headers.get("X-RateLimit-Reset")) });
        return;
      }
      if (!res.ok || !res.body) {
        const err = await readErrorMessage(res, "The Strategist is unavailable right now.");
        setMessages((m) => patchLast(m, (msg) => ({ ...msg, text: err })));
        return;
      }

      await consumeSse(res.body.getReader(), (chunk) => {
        if (chunk.kind === "error" && chunk.code === "AI_QUOTA") {
          setQuota({ kind: "ai" });
          setMessages((m) => m.slice(0, -1));
          setThinking(null);
          return;
        }
        if (chunk.kind === "tool") {
          if (chunk.name === "model_route" && chunk.status === "done") {
            const r = chunk.result as { providerName?: string; modelLabel?: string; reason?: string } | undefined;
            if (r?.providerName && r?.modelLabel) {
              setRouteInfo({ provider: r.providerName, model: r.modelLabel, reason: r.reason ?? "" });
              setThinking(`Using ${r.modelLabel}…`);
            }
            return;
          }
          if (chunk.name === "retrieval") {
            if (chunk.status === "start") {
              setThinking("Searching your roadmap and knowledge base…");
            } else if (chunk.status === "done") {
              const r = chunk.result as { kbHits?: number; userHits?: number } | undefined;
              const found = (r?.kbHits ?? 0) + (r?.userHits ?? 0);
              setThinking(found ? `Grounded in ${found} passage${found === 1 ? "" : "s"}…` : null);
            }
            return;
          }
          if (chunk.status === "start" && chunk.name === "web_search") {
            setThinking("Searching the web…");
          } else if (chunk.status === "done" && chunk.name === "web_search") {
            const r = chunk.result as { sources?: number } | undefined;
            setThinking(
              r?.sources
                ? `Read ${r.sources} source${r.sources === 1 ? "" : "s"} - synthesizing…`
                : null,
            );
          } else if (chunk.status === "error") {
            setThinking(null);
          }
          return;
        }
        if (chunk.kind === "verification") {
          // Deterministic numeric guard fired: the answer quotes a figure that
          // is in none of its sources. Say so where the student will see it.
          assistantText += `\n\n> **Verify before relying on this.** ${chunk.message}`;
          setMessages((m) =>
            patchLast(m, (message) => ({
              ...message,
              text: assistantText,
            })),
          );
          return;
        }
        if (chunk.kind === "done") setThinking(null);
        if (chunk.kind === "text") assistantText += chunk.delta;
        if (chunk.kind === "source") assistantSources.push({ label: chunk.label, uri: chunk.uri, kind: chunk.source });
        setMessages((m) => {
          const last = m[m.length - 1];
          if (!last || last.role !== "agent") return m;
          if (chunk.kind === "text") {
            if (!last.text) setThinking(null);
            return [...m.slice(0, -1), { ...last, text: last.text + chunk.delta }];
          }
          if (chunk.kind === "source") {
            const src: WebSource = { label: chunk.label, uri: chunk.uri, kind: chunk.source };
            return [...m.slice(0, -1), { ...last, sources: [...last.sources, src] }];
          }
          if (chunk.kind === "error") {
            return [...m.slice(0, -1), { ...last, text: chunk.message }];
          }
          return m;
        });
      });
      if (tid && assistantText.trim()) {
        void persistMessage(tid, "assistant", assistantText, {
          sources: assistantSources,
          mode,
          providerId: routeInfo?.provider,
          modelId: routeInfo?.model,
        });
      }
    } catch {
      // Stopped on purpose (another conversation was opened): leave quietly.
      if (controller.signal.aborted) return;
      setMessages((m) => patchLast(m, (msg) => ({ ...msg, text: msg.text || "The Strategist disconnected. Ask again to retry." })));
    } finally {
      if (inflight.current === controller) inflight.current = null;
      setStreaming(false);
      setThinking(null);
    }
  }, [input, streaming, mode, model, routeMode, offline, allowPaid, routeInfo, ensureThread, persistMessage, demo]);

  // A real exchange exists (not just the seed greeting) → show the thread.
  const hasConversation = messages.some((m) => m.role === "user");
  const visibleMessages = messages.filter((m) => m.id !== "seed");
  const lastAgentId = [...messages].reverse().find((m) => m.role === "agent")?.id;

  const railCol = railCollapsed ? "48px" : `${railWidth}px`;
  const gridCols = bp === "mobile" ? "1fr" : `${railCol} minmax(0, 1fr)`;

  const modelSettings = (
    <SpeedPicker tone="page" value={routeMode} onChange={setRouteMode} />
  );

  return (
    <div
      className={cn(
        "h-full min-h-0 grid overflow-hidden",
        !resizingRail && "transition-[grid-template-columns] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]",
      )}
      style={{ gridTemplateColumns: gridCols }}
    >
      {/* ─── Conversation list - grid column (md+) or drawer (mobile) ─── */}
      {bp !== "mobile" ? (
        <ChatHistoryRail
          activeId={threadId}
          onSelect={openThread}
          onNew={startNewChat}
          collapsed={railCollapsed}
          onToggleCollapse={toggleRailCollapsed}
          reloadKey={threadsReloadKey}
          width={railWidth}
          onResize={setRailWidthClamped}
          resizing={resizingRail}
          onResizeStart={() => setResizingRail(true)}
          onResizeEnd={() => setResizingRail(false)}
          demo={demo}
        />
      ) : (
        <>
          {mobileChatsOpen && (
            <button
              aria-label="Close conversations"
              onClick={() => setMobileChatsOpen(false)}
              className="fixed inset-0 z-40 bg-ink/50 backdrop-blur-sm"
            />
          )}
          <div
            className={cn(
              "fixed inset-y-0 left-0 z-50 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]",
              mobileChatsOpen ? "translate-x-0" : "-translate-x-full",
            )}
          >
            <ChatHistoryRail
              activeId={threadId}
              onSelect={(id) => { openThread(id); setMobileChatsOpen(false); }}
              onNew={(id) => { startNewChat(id); setMobileChatsOpen(false); }}
              collapsed={false}
              onToggleCollapse={() => setMobileChatsOpen(false)}
              reloadKey={threadsReloadKey}
              width={Math.min(railWidth, 320)}
              onResize={() => {}}
              resizing={false}
              onResizeStart={() => {}}
              onResizeEnd={() => {}}
              demo={demo}
            />
          </div>
        </>
      )}

      {/* ─── Conversation ───
          min-h-0 is critical: grid children default to min-height:auto and
          would grow past the row, leaving the inner scroller unconstrained. */}
      <div ref={chatColRef} className="relative flex min-h-0 min-w-0 flex-col bg-paper">
        {/* Slim header: title, profile, new chat. Everything else lives in
            the composer's tune menu or the profile popover. */}
        <header className="flex h-14 shrink-0 items-center gap-2 px-3 sm:px-5">
          {bp === "mobile" && (
            <button
              onClick={() => setMobileChatsOpen(true)}
              aria-label="Open conversations"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-dim transition-colors hover:bg-polaris-500/[0.08] hover:text-ink"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M4 7h16M4 12h10M4 17h16" /></svg>
            </button>
          )}
          <div className="flex min-w-0 items-baseline gap-2">
            <h1 className="font-serif text-[17px] font-bold tracking-[-0.01em] text-ink">Strategist</h1>
            <span className="hidden truncate text-[12.5px] text-ink-muted sm:inline">
              {MODES.find((m) => m.id === mode)?.label ?? "General"}
            </span>
          </div>
          <div className="ml-auto flex items-center gap-1">
            <ProfileMenu
              studentName={studentName}
              grade={grade}
              initials={initials}
              avatarUrl={avatarUrl}
              contextRows={contextRows}
              gapRows={gapRows}
              benchmarkNote={benchmarkNote}
            />
            <button
              // The demo keeps threads in this browser; a fresh one has to
              // exist first, or the active (old) thread would reload.
              onClick={() => startNewChat(demo ? createDemoStrategistThread(mode, "main").id : undefined)}
              aria-label="New chat"
              title="New chat"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-dim transition-colors hover:bg-polaris-500/[0.08] hover:text-ink"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
            </button>
          </div>
        </header>

        {/* Messages, or the welcome when the chat is fresh */}
        <div ref={scroller} className="polaris-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {threadLoading && !hasConversation ? (
            <div className="mx-auto w-full max-w-[720px] space-y-6 px-5 py-8 sm:px-8" aria-busy="true" aria-label="Opening conversation">
              <div className="ml-auto h-9 w-48 animate-pulse rounded-2xl bg-polaris-500/[0.08] dark:bg-white/[0.06]" />
              <div className="space-y-2.5">
                <div className="h-3.5 w-[85%] animate-pulse rounded-full bg-polaris-500/[0.08] dark:bg-white/[0.06]" />
                <div className="h-3.5 w-[70%] animate-pulse rounded-full bg-polaris-500/[0.08] dark:bg-white/[0.06]" />
                <div className="h-3.5 w-[78%] animate-pulse rounded-full bg-polaris-500/[0.08] dark:bg-white/[0.06]" />
              </div>
            </div>
          ) : !hasConversation ? (
            <div className="mx-auto flex min-h-full w-full max-w-[720px] flex-col justify-center px-5 pb-10 pt-6 sm:px-8">
              <PolarisGlyph size={44} />
              <h2 className="mt-5 text-balance font-serif text-[clamp(26px,3.2vw,34px)] font-bold leading-[1.15] tracking-[-0.02em] text-ink">
                What should we work on today?
              </h2>
              <p className="mt-2 max-w-[52ch] text-[15px] leading-relaxed text-ink-dim">
                I know your profile, roadmap and deadlines. Ask about anything on your path and I&apos;ll answer with sources and a next step.
              </p>
              <div className="mt-7 grid gap-2 sm:grid-cols-2">
                {SUGGESTIONS.slice(0, 4).map((q) => (
                  <button
                    key={q}
                    onClick={() => send(q)}
                    disabled={streaming}
                    className="group flex items-center justify-between gap-3 rounded-2xl border border-polaris-500/15 px-4 py-3 text-left text-[14px] text-ink transition-colors hover:border-polaris-500/35 hover:bg-polaris-500/[0.05] disabled:opacity-50 dark:border-white/[0.1]"
                  >
                    <span>{q}</span>
                    <svg className="shrink-0 text-ink-muted transition-transform duration-200 group-hover:translate-x-0.5" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto w-full max-w-[720px] space-y-7 px-5 py-6 sm:px-8">
              {visibleMessages.map((m) => (
                <ChatTurn
                  key={m.id}
                  role={m.role}
                  text={m.text}
                  sources={m.sources.map((s) => ({ label: s.label, uri: s.uri, kind: s.kind }))}
                  tone="page"
                  streaming={streaming && m.id === lastAgentId}
                >
                  {m.gap && <div className="mt-3"><GapAnalysis rows={gapRows} note={benchmarkNote} /></div>}
                </ChatTurn>
              ))}
              {thinking && streaming && <ThinkingRow label={thinking} tone="page" />}
            </div>
          )}
        </div>

        {/* Composer */}
        {/* On phones the composer clears the floating navigation button. */}
        <div className={cn("shrink-0 px-3 pt-2 sm:px-5", bp === "mobile" ? "pb-[84px]" : "pb-4")}>
          <div className="mx-auto w-full max-w-[720px]">
            <ChatComposer
              tone="page"
              value={input}
              onChange={setInput}
              onSend={() => send()}
              streaming={streaming}
              placeholder="Ask the Strategist"
              modes={MODES}
              mode={mode}
              setMode={setMode}
              defaultMode="general"
              settings={modelSettings}
              footnote={
                <>
                  Grounded in your profile, roadmap and cited sources. Check deadlines and requirements on official pages.
                  {remaining !== null && <> · {remaining} messages left</>}
                </>
              }
            />
          </div>
        </div>
      </div>
      {quota && <QuotaModal quota={quota} onClose={() => setQuota(null)} />}
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════ */

/** Readable labels for the stored grade codes. */
const GRADE_LABELS: Record<string, string> = {
  middle: "Middle school",
  "early-hs": "SSC (Class 9-10)",
  "late-hs": "HSC (Class 11-12)",
  undergrad: "Undergraduate",
  "recent-grad": "Recent graduate",
};

/**
 * The student's live context, folded into one header button: who they are,
 * the numbers the Strategist reads, and how they compare with admits.
 */
function ProfileMenu({
  studentName, grade, initials, avatarUrl, contextRows, gapRows, benchmarkNote,
}: {
  studentName: string;
  grade: string;
  initials: string;
  avatarUrl?: string;
  contextRows: CtxRow[];
  gapRows: GapRow[];
  benchmarkNote?: string;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const photo = useLiveAvatar(avatarUrl);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={cn(
          "inline-flex h-9 items-center gap-2 rounded-full pl-1 pr-3 text-[13px] font-medium text-ink-dim transition-colors hover:bg-polaris-500/[0.08] hover:text-ink",
          open && "bg-polaris-500/[0.08] text-ink",
        )}
      >
        <Avatar initials={initials} src={photo} size={26} />
        <span className="hidden sm:inline">Your profile</span>
        <svg className={cn("transition-transform duration-200", open && "rotate-180")} width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {open && (
        <div
          role="dialog"
          aria-label="Your profile"
          className="absolute right-0 top-[calc(100%+8px)] z-40 w-[min(440px,calc(100vw-24px))] origin-top-right animate-fadeUp rounded-2xl border border-polaris-500/15 bg-paper-card p-4 shadow-[0_22px_48px_-18px_rgba(44,24,16,0.4)] dark:border-white/[0.12]"
        >
          <div className="flex items-center gap-3">
            <Avatar initials={initials} src={photo} size={36} ring />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[14.5px] font-semibold text-ink">{studentName}</div>
              <div className="text-[12.5px] text-ink-muted">{GRADE_LABELS[grade] ?? grade}</div>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[12px] text-aurora-700 dark:text-aurora-200">
              <span className="h-1.5 w-1.5 rounded-full bg-aurora-500" /> Synced
            </span>
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-polaris-500/10 pt-3">
            {contextRows.map((r) => (
              <div key={r.k} className="min-w-0">
                <dt className="text-[11.5px] text-ink-muted">{r.k}</dt>
                <dd className="truncate text-[14px] font-semibold tabular-nums text-ink">{r.v}</dd>
              </div>
            ))}
          </dl>
          {gapRows.length > 0 && (
            <div className="mt-4">
              <GapAnalysis rows={gapRows} note={benchmarkNote} />
            </div>
          )}
          <p className="mt-3 text-[12px] leading-relaxed text-ink-muted">
            The Strategist reads these with your roadmap and deadlines on every answer.
          </p>
        </div>
      )}
    </div>
  );
}

function GapAnalysis({ rows, note }: { rows: GapRow[]; note?: string }) {
  return (
    <Card className="overflow-hidden">
      <div className="px-4 py-2.5 border-b border-polaris-500/10 flex items-center gap-2">
        <Icon.spark size={14} />
        <div className="text-[12.5px] font-semibold text-ink">Your signals vs. available benchmarks</div>
        <Pill tone="aurora" className="ml-auto">estimate</Pill>
      </div>
      <table className="w-full text-[12.5px]">
        <thead className="text-[10.5px] uppercase tracking-wider text-ink-muted font-medium">
          <tr className="text-left">
            <th className="px-4 py-1.5 font-medium">Signal</th>
            <th className="px-2 py-1.5 font-medium">You</th>
            <th className="px-2 py-1.5 font-medium">Reference</th>
            <th className="px-4 py-1.5 font-medium">Next move</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-polaris-500/10">
              <td className="px-4 py-2 text-ink">{r.signal}</td>
              <td className="px-2 py-2 font-mono text-ink-dim">{r.you}</td>
              <td className={cn("px-2 py-2 font-mono", r.reference === "Not measured" ? "text-ink-muted" : "text-aurora-600")}>{r.reference ?? r.admit ?? "Not available"}</td>
              <td className="px-4 py-2 text-polaris-500 font-medium">{r.move}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {note && <p className="px-4 py-2.5 text-[10.5px] leading-relaxed text-ink-muted border-t border-polaris-500/10">{note}</p>}
    </Card>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   MODEL PICKER - light theme variant (different from the dark right-rail)
   ════════════════════════════════════════════════════════════════════════ */

function patchLast(m: Msg[], fn: (msg: Msg) => Msg): Msg[] {
  if (!m.length) return m;
  const last = m[m.length - 1];
  if (last.role !== "agent") return m;
  return [...m.slice(0, -1), fn(last)];
}

async function consumeSse(reader: ReadableStreamDefaultReader<Uint8Array>, onChunk: (c: StrategistChunk) => void) {
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let idx;
    while ((idx = buf.indexOf("\n\n")) !== -1) {
      const raw = buf.slice(0, idx);
      buf = buf.slice(idx + 2);
      for (const line of raw.split("\n")) {
        if (!line.startsWith("data:")) continue;
        try { onChunk(JSON.parse(line.slice(5).trim()) as StrategistChunk); } catch { /* ignore */ }
      }
    }
  }
}
