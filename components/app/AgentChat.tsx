"use client";

/**
 * Persistent right-rail Strategist chat. Streams /api/strategist over SSE,
 * with abort, reconnect, and a small client-side message cache. The panel
 * visibility is controlled by `documentElement.dataset.agentOpen` (set by
 * the TopBar toggle) and persists across reloads via localStorage.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { gemmaHeaders, getBrowserKnowledgeNotes } from "@/lib/gemma/browser-key";
import { usePathname } from "next/navigation";
import { Avatar, Tag } from "./ui";
import { QuotaModal, readErrorMessage, resetHintFrom, type QuotaState } from "./QuotaModal";
import { ChatComposer, ChatTurn, PolarisGlyph, SpeedPicker, ThinkingRow } from "./strategist/chat-ui";
import type { CmpRouteMode } from "./CompactModelPicker";
import type { StrategistChunk } from "@/lib/strategist/schemas";
import type { StrategistMessage, StrategistSource } from "@/types/app";
import {
  useRoadmapStrategist, roadmapStore, findNode, currentFocus,
  deriveInsight, deriveQuickPrompts, strategistContextPayload,
  type RoadmapDoc,
} from "@/lib/roadmap/store";
import { cn } from "@/lib/cn";
import {
  appendDemoStrategistMessage,
  ensureDemoStrategistThread,
  getDemoStrategistThread,
  recentTurns,
} from "@/lib/demo/strategist-history";

type Props = {
  studentInitials: string;
  pathLabel: string;
  contextChips?: string[];
  demo?: boolean;
};

const STORAGE_KEY = "polaris.strategist.thread";
const MODEL_KEY = "polaris.strategist.model";
const MODE_KEY = "polaris.strategist.mode";
const PAID_KEY = "polaris.strategist.allowPaid";
const OFFLINE_KEY = "polaris.strategist.offline";
const ROUTE_MODE_KEY = "polaris.strategist.routeMode";
/** Shared with StrategistClient - both surfaces read/write the same thread. */
const ACTIVE_THREAD_KEY = "polaris.chat.activeThread";
const WIDTH_KEY = "polaris.strategist.railWidth";
const DEFAULT_RAIL_WIDTH = 416;
const MIN_RAIL_WIDTH = 360;
const MAX_RAIL_WIDTH = 520;

type Mode = "general" | "research" | "study" | "coding";
type Tier = "free" | "paid" | "local";

type ProviderInfo = {
  id: string;
  name: string;
  defaultTier: Tier;
  configured: boolean;
  models: Array<{ id: string; label: string; tier: Tier; legacy?: boolean }>;
};

type ModelChoice = { providerId: string; modelId: string } | "auto";

const DEMO_PROVIDERS: ProviderInfo[] = [{
  id: "gemma",
  name: "Polaris",
  defaultTier: "free",
  configured: true,
  models: [
    { id: "gemma-4-26b-a4b-it", label: "Polaris AI", tier: "free" },
    { id: "gemma-4-31b-it", label: "Polaris AI Advanced", tier: "free" },
  ],
}];

const MODES: Array<{ id: Mode; label: string }> = [
  { id: "general",  label: "General"  },
  { id: "research", label: "Research" },
  { id: "study",    label: "Study"    },
  { id: "coding",   label: "Coding"   },
];

export function AgentChat({ studentInitials, pathLabel, contextChips = [], demo = false }: Props) {
  // Start empty on both server and client - sessionStorage can't be read
  // during SSR, so initializing from it desyncs hydration. The cached thread
  // is restored in the effect just below (declared before the persist effect
  // so it reads the cache before anything rewrites it).
  const [messages, setMessages] = useState<StrategistMessage[]>([]);
  // Read when sending, so the request carries the turns before this question.
  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  useEffect(() => {
    if (demo) {
      const thread = getDemoStrategistThread();
      if (thread?.messages.length) {
        setMessages(thread.messages.map((message) => ({
          id: message.id,
          role: message.role === "user" ? "user" : "agent",
          text: message.text,
          sources: message.sources,
          createdAt: message.createdAt,
        })));
      }
      return;
    }
    const cached = loadCachedThread();
    if (cached.length) setMessages(cached);
  }, [demo]);
  const [draft, setDraft] = useState("");
  const [streaming, setStreaming] = useState(false);
  // Read by the thread-sync effect, which must not replace a reply mid-stream.
  const streamingRef = useRef(false);
  streamingRef.current = streaming;
  // What the strategist is doing right now ("Searching the web…" etc).
  // Cleared on each `done` or `error`, and on each new send.
  const [thinking, setThinking] = useState<string | null>(null);
  const [open, setOpen] = useState(true);
  const [quota, setQuota] = useState<QuotaState | null>(null);
  // Multi-provider state.
  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [model, setModel] = useState<ModelChoice>("auto");
  const [mode, setMode] = useState<Mode>("general");
  const [routeMode, setRouteMode] = useState<CmpRouteMode>("balanced");
  const [allowPaid, setAllowPaid] = useState(false);
  const [offline, setOffline] = useState(false);
  // Guards the server write-through: skip until the saved pref has loaded.
  const prefLoadedRef = useRef(false);
  const [routeInfo, setRouteInfo] = useState<{ provider: string; model: string; reason: string } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const asideRef = useRef<HTMLElement | null>(null);

  // Wheel routing when the cursor is over the rail. Priority:
  //   1. If the messages scroller has its own overflow AND the cursor is
  //      inside it, let the browser scroll natively.
  //   2. Otherwise forward the wheel to the <main> element so the user can
  //      scroll the roadmap / deadlines / etc. without moving the mouse off
  //      the rail.
  //   3. Final fallback: if main has nothing to scroll either, scroll the
  //      messages region (in case it does have overflow but the cursor is
  //      over the header/composer/etc.).
  useEffect(() => {
    const aside = asideRef.current;
    const scroll = scroller.current;
    if (!aside) return;
    function onWheel(e: WheelEvent) {
      const targetIsInScroll =
        !!scroll && e.target instanceof Node && scroll.contains(e.target);
      const scrollHasOverflow = !!scroll && scroll.scrollHeight > scroll.clientHeight;
      if (targetIsInScroll && scrollHasOverflow) return;
      const main = document.querySelector<HTMLElement>("main");
      if (main && main.scrollHeight > main.clientHeight) {
        e.preventDefault();
        main.scrollBy({ top: e.deltaY, behavior: "auto" });
        return;
      }
      if (scroll && scrollHasOverflow) {
        e.preventDefault();
        scroll.scrollBy({ top: e.deltaY, behavior: "auto" });
      }
    }
    aside.addEventListener("wheel", onWheel, { passive: false });
    return () => aside.removeEventListener("wheel", onWheel);
  }, []);

  // Hydrate persisted picker state: localStorage first (instant), then the
  // server-saved preference (source of truth - follows the user across
  // devices). Only after the server answer do we start writing back.
  useEffect(() => {
    try {
      const m = localStorage.getItem(MODEL_KEY);
      if (m === "auto" || m === null) setModel("auto");
      else setModel(JSON.parse(m) as ModelChoice);
      const md = localStorage.getItem(MODE_KEY) as Mode | null;
      if (md && (MODES.some((x) => x.id === md))) setMode(md);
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
      .catch(() => { /* offline/unauthenticated - local state stands */ })
      .finally(() => { if (!cancelled) prefLoadedRef.current = true; });
    return () => { cancelled = true; };
  }, [demo]);
  useEffect(() => { localStorage.setItem(MODEL_KEY, model === "auto" ? "auto" : JSON.stringify(model)); }, [model]);
  useEffect(() => { localStorage.setItem(MODE_KEY, mode); }, [mode]);
  useEffect(() => { localStorage.setItem(ROUTE_MODE_KEY, routeMode); }, [routeMode]);
  useEffect(() => { localStorage.setItem(PAID_KEY, String(allowPaid)); }, [allowPaid]);
  useEffect(() => { localStorage.setItem(OFFLINE_KEY, String(offline)); }, [offline]);

  // Write-through: debounce-save the preference server-side so it persists
  // across devices and steers server jobs (roadmap generation, replans).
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
    if (demo) {
      setProviders(DEMO_PROVIDERS);
      return;
    }
    try {
      const r = await fetch("/api/providers", { cache: "no-store" });
      if (!r.ok) return;
      const data = await r.json();
      if (data?.providers) setProviders(data.providers as ProviderInfo[]);
    } catch { /* ignore */ }
  }, [demo]);

  useEffect(() => {
    if (!open) return;
    void refreshProviders();
  }, [open, refreshProviders]);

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

  // Hydrate visibility from the html data attribute (set by TopBar).
  useEffect(() => {
    const saved = localStorage.getItem("polaris.agentOpen");
    if (saved !== null) setOpen(saved !== "false");
    const obs = new MutationObserver(() => {
      const v = document.documentElement.dataset.agentOpen;
      if (v !== undefined) setOpen(v !== "false");
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-agent-open"] });
    return () => obs.disconnect();
  }, []);

  // Resizable rail width (right-side strategy panel). Persisted, clamped.
  const [railWidth, setRailWidth] = useState<number>(DEFAULT_RAIL_WIDTH);
  const [resizing, setResizing] = useState(false);
  // Below xl the rail is an overlay opened from a floating button.
  const [mobileOpen, setMobileOpen] = useState(false);

  // ─── Roadmap ⇄ Strategist shared store ───
  const roadmapState = useRoadmapStrategist();
  const selectedNode = findNode(roadmapState.doc, roadmapState.selectedNodeId);
  const focusNode = selectedNode ?? currentFocus(roadmapState.doc);
  const insight = useMemo(() => deriveInsight(roadmapState), [roadmapState]);
  const quickPrompts = useMemo(() => deriveQuickPrompts(roadmapState), [roadmapState]);
  const [applyBusy, setApplyBusy] = useState(false);
  const [applied, setApplied] = useState<string | null>(null);

  // "Ask Strategist about this node" focuses the rail with context loaded.
  useEffect(() => {
    function onOpen(e: Event) {
      setMobileOpen(true);
      const draft = (e as CustomEvent<{ draft?: string }>).detail?.draft;
      if (draft) setDraft(draft);
    }
    window.addEventListener("polaris:openAgentRail", onOpen);
    return () => window.removeEventListener("polaris:openAgentRail", onOpen);
  }, []);

  // Apply an actionable insight: the Strategist rewrites upcoming phases.
  const applyInsight = useCallback(async (reason: string) => {
    setApplyBusy(true);
    try {
      if (demo) {
        roadmapStore.emit("STRATEGIST_RECOMMENDATION_APPLIED", `Demo recommendation: ${reason.slice(0, 120)}`);
        setApplied("Preview applied to this browser session.");
        setTimeout(() => setApplied(null), 8000);
        return;
      }
      const r = await fetch("/api/roadmap/v2/adapt", {
        method: "POST",
        headers: { "content-type": "application/json", ...gemmaHeaders() },
        body: JSON.stringify({ reason }),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.doc) {
        roadmapStore.setDoc(d.doc as RoadmapDoc);
        roadmapStore.emit("STRATEGIST_RECOMMENDATION_APPLIED", `Applied: ${reason.slice(0, 120)}`);
        const last = (d.doc as RoadmapDoc).adaptations.slice(-1)[0];
        setApplied(last?.reason ?? "Roadmap updated.");
        setTimeout(() => setApplied(null), 8000);
      }
    } finally {
      setApplyBusy(false);
    }
  }, [demo]);
  useEffect(() => {
    const v = parseInt(localStorage.getItem(WIDTH_KEY) ?? "", 10);
    if (Number.isFinite(v) && v >= MIN_RAIL_WIDTH && v <= MAX_RAIL_WIDTH) {
      setRailWidth(v);
    } else if (Number.isFinite(v)) {
      // Drop legacy widths that can overwhelm the main workspace.
      try { localStorage.removeItem(WIDTH_KEY); } catch {}
      setRailWidth(DEFAULT_RAIL_WIDTH);
    }
  }, []);
  const applyRailWidth = useCallback((px: number) => {
    const clamped = Math.max(MIN_RAIL_WIDTH, Math.min(MAX_RAIL_WIDTH, Math.round(px)));
    setRailWidth(clamped);
    try { localStorage.setItem(WIDTH_KEY, String(clamped)); } catch {}
  }, []);

  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [messages, streaming]);

  useEffect(() => {
    if (!demo) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-50)));
  }, [messages, demo]);

  /* ─── Thread sync with the /strategist page ───
   * Both surfaces share one active thread (id in localStorage). The rail
   * reloads that thread's messages whenever the route changes - so a
   * conversation started or continued on /strategist appears here, and vice
   * versa. A new or cleared thread empties the rail instead of leaving the
   * previous conversation on screen. A reply still streaming here is kept. */
  const pathnameForSync = usePathname();
  const threadIdRef = useRef<string | null>(null);
  const loadedThreadRef = useRef<string | null>(null);

  useEffect(() => {
    if (streamingRef.current) return;
    if (demo) {
      const thread = getDemoStrategistThread();
      threadIdRef.current = thread?.id ?? null;
      loadedThreadRef.current = thread?.id ?? null;
      setMessages((thread?.messages ?? []).map((message) => ({
        id: message.id,
        role: message.role === "user" ? "user" : "agent",
        text: message.text,
        sources: message.sources,
        createdAt: message.createdAt,
      })));
      return;
    }
    const id = localStorage.getItem(ACTIVE_THREAD_KEY) || null;
    threadIdRef.current = id;
    if (!id) {
      // /strategist started a new chat (or the thread was removed).
      if (loadedThreadRef.current) setMessages([]);
      loadedThreadRef.current = null;
      return;
    }
    let cancelled = false;
    fetch(`/api/chat/threads/${id}/messages`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled || !d?.messages || streamingRef.current) return;
        const sameThread = loadedThreadRef.current === id;
        loadedThreadRef.current = id;
        const loaded: StrategistMessage[] = d.messages.map(
          (m: { id: string; role: "user" | "assistant"; text: string; sources?: StrategistSource[]; createdAt?: string }) => ({
            id: m.id,
            role: m.role === "user" ? "user" : "agent",
            text: m.text,
            sources: m.sources ?? [],
            createdAt: m.createdAt ?? new Date().toISOString(),
          }),
        );
        // Saves are best-effort and may lag a reply that just finished here.
        setMessages((current) => (sameThread && loaded.length < current.length ? current : loaded));
      })
      .catch(() => { /* thread may have been deleted - keep local cache */ });
    return () => { cancelled = true; };
  }, [pathnameForSync, demo]);

  /** Create (or reuse) the shared thread; returns its id. */
  const ensureThread = useCallback(async (firstUserText: string): Promise<string | null> => {
    if (demo) {
      const thread = ensureDemoStrategistThread(firstUserText, mode, "sidebar");
      threadIdRef.current = thread.id;
      loadedThreadRef.current = thread.id;
      return thread.id;
    }
    if (threadIdRef.current) return threadIdRef.current;
    try {
      const title = firstUserText.length > 60 ? firstUserText.slice(0, 57) + "…" : firstUserText;
      const res = await fetch("/api/chat/threads", {
        method: "POST",
        headers: { "content-type": "application/json", ...gemmaHeaders() },
        body: JSON.stringify({ title }),
      });
      if (!res.ok) return null;
      const d = await res.json();
      const id = (d?.thread?.id as string | undefined) ?? null;
      if (id) {
        threadIdRef.current = id;
        loadedThreadRef.current = id; // we already hold its messages locally
        try { localStorage.setItem(ACTIVE_THREAD_KEY, id); } catch { /* ignore */ }
      }
      return id;
    } catch {
      return null;
    }
  }, [demo, mode]);

  const persistMessage = useCallback(async (
    tid: string,
    role: "user" | "assistant",
    text: string,
    sources?: StrategistSource[],
  ) => {
    if (!text.trim()) return;
    if (demo) {
      appendDemoStrategistMessage(tid, {
        role,
        text,
        sources: sources ?? [],
      }, mode, "sidebar");
      return;
    }
    try {
      await fetch(`/api/chat/threads/${tid}/messages`, {
        method: "POST",
        headers: { "content-type": "application/json", ...gemmaHeaders() },
        body: JSON.stringify({ role, text, ...(sources?.length ? { sources } : {}), mode }),
      });
    } catch { /* best-effort */ }
  }, [mode, demo]);

  const send = useCallback(async (override?: string) => {
    const text = (override ?? draft).trim();
    if (!text || streaming) return;
    const userMsg: StrategistMessage = {
      id: crypto.randomUUID(), role: "user", text, createdAt: new Date().toISOString(),
    };
    const placeholder: StrategistMessage = {
      id: crypto.randomUUID(), role: "agent", text: "", sources: [], createdAt: new Date().toISOString(),
    };
    setMessages(m => [...m, userMsg, placeholder]);
    setDraft("");
    setStreaming(true);
    setThinking(null);
    setRouteInfo(null);

    // Persist to the shared thread so /strategist sees this exchange too.
    const tid = await ensureThread(text);
    if (tid) void persistMessage(tid, "user", text);
    let agentText = "";
    const agentSources: StrategistSource[] = [];

    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      if (demo) {
        setThinking("Consulting Polaris…");
        const response = await fetch("/api/demo/strategist", {
          method: "POST",
          headers: { "content-type": "application/json", ...gemmaHeaders() },
          body: JSON.stringify({
            message: text,
            history: recentTurns(messagesRef.current),
            section: pathnameForSync.split("/")[2] || "roadmap",
            roadmapSummary: JSON.stringify(strategistContextPayload(roadmapStore.get())),
            knowledgeNotes: getBrowserKnowledgeNotes(),
            mode,
            routeMode,
          }),
          signal: ctrl.signal,
        });
        if (response.status === 429) {
          setMessages(m => m.slice(0, -1));
          setQuota({ kind: "plan", topTier: true, resetHint: resetHintFrom(response.headers.get("X-RateLimit-Reset")) });
          return;
        }
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          // Show the server's own reason (busy, over capacity) instead of the
          // generic "disconnected" line the catch below uses for network loss.
          setMessages((items) => withLastAgent(items, (message) => ({ ...message, text: data?.error || "The Strategist is temporarily unavailable." })));
          return;
        }
        const sources: StrategistSource[] = (data.sources || []).map((source: { title?: string; source?: string }) => ({
          label: source.title || "Polaris knowledge base",
          uri: "#",
          kind: "kb" as const,
        }));
        setMessages((items) => withLastAgent(items, (message) => ({ ...message, text: data.text, sources })));
        if (tid) void persistMessage(tid, "assistant", data.text, sources);
        setRouteInfo({ provider: "Polaris AI", model: "Polaris AI", reason: "Competition demo route" });
        return;
      }
      const body: Record<string, unknown> = {
        message: text,
        // Lets the server load recent turns and resolve follow-up references
        // ("what about the second one?") before retrieval.
        ...(tid ? { threadId: tid } : {}),
        mode,
        routeMode,
        offline,
        allowPaid,
        // Live roadmap context: focused node + recent events from the store.
        roadmapContext: strategistContextPayload(roadmapStore.get()),
      };
      if (model === "auto") {
        body.autoSelect = true;
      } else {
        body.model = { providerId: model.providerId, modelId: model.modelId };
      }
      const res = await fetch("/api/strategist", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...gemmaHeaders() },
        body: JSON.stringify(body),
        signal: ctrl.signal,
      });
      if (res.status === 429) {
        // Plan message budget exhausted - drop the empty placeholder, pop the modal.
        setMessages(m => m.slice(0, -1));
        setQuota({ kind: "plan", resetHint: resetHintFrom(res.headers.get("X-RateLimit-Reset")) });
        return;
      }
      if (!res.ok || !res.body) {
        const err = await readErrorMessage(res, "The Strategist is unavailable right now.");
        setMessages(m => withLastAgent(m, msg => ({ ...msg, text: err })));
        return;
      }
      await consumeSse(res.body.getReader(), chunk => {
        if (chunk.kind === "error" && chunk.code === "AI_QUOTA") {
          setQuota({ kind: "ai" });
          setMessages(m => m.slice(0, -1));
          setThinking(null);
          return;
        }
        // Surface research progress as a small inline indicator.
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
            const r = chunk.result as { sources?: number; queries?: string[] } | undefined;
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
          agentText += `

> **Verify before relying on this.** ${chunk.message}`;
          setMessages((items) =>
            withLastAgent(items, (message) => ({ ...message, text: agentText })),
          );
          return;
        }
        if (chunk.kind === "done") {
          setThinking(null);
        }
        if (chunk.kind === "text") agentText += chunk.delta;
        if (chunk.kind === "source") agentSources.push({ label: chunk.label, uri: chunk.uri, kind: chunk.source });
        setMessages(m => {
          const last = m[m.length - 1];
          if (!last || last.role !== "agent") return m;
          if (chunk.kind === "text") {
            // First text chunk → clear the "searching…" hint, we're answering now.
            if (!last.text) setThinking(null);
            return [...m.slice(0, -1), { ...last, text: (last.text ?? "") + chunk.delta }];
          }
          if (chunk.kind === "source") {
            const src: StrategistSource = { label: chunk.label, uri: chunk.uri, kind: chunk.source };
            return [...m.slice(0, -1), { ...last, sources: [...(last.sources ?? []), src] }];
          }
          if (chunk.kind === "error") {
            return [...m.slice(0, -1), { ...last, text: chunk.message }];
          }
          return m;
        });
      });
      // Persist the assistant's full reply to the shared thread.
      if (tid && agentText.trim()) void persistMessage(tid, "assistant", agentText, agentSources);
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setMessages(m => withLastAgent(m, msg => ({ ...msg, text: "The Strategist disconnected. Tap a suggestion to retry." })));
      }
    } finally {
      setStreaming(false);
      setThinking(null);
      abortRef.current = null;
    }
  }, [draft, streaming, mode, model, routeMode, offline, allowPaid, ensureThread, persistMessage, demo, pathnameForSync]);

  function stop() { abortRef.current?.abort(); }

  // The /strategist page already hosts the full-feature chat in the main
  // canvas - don't duplicate it as a right rail there.
  const pathname = usePathname();
  if (pathname === "/strategist" || pathname === "/demo/strategist") return null;

  if (!open) return null;

  return (
    <>
    {/* Floating chat trigger - below xl only */}
    {!mobileOpen && (
      // A dark brown pill in either theme: the compass mark says "Polaris",
      // the label says what it does, and the needle swings on hover.
      <button
        onClick={() => setMobileOpen(true)}
        aria-label="Open Strategist chat"
        className="group xl:hidden fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] right-5 z-40 inline-flex h-12 items-center gap-2.5 rounded-full bg-[#2a1d15] pl-1.5 pr-1.5 text-[#f6efe6] ring-1 ring-inset ring-white/[0.08] shadow-[0_10px_28px_-10px_rgba(20,12,8,0.65),0_2px_6px_-2px_rgba(20,12,8,0.4)] transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-[0_16px_34px_-12px_rgba(20,12,8,0.7),0_3px_8px_-3px_rgba(20,12,8,0.45)] active:translate-y-0 active:scale-[0.97] sm:pr-4"
      >
        <span className="relative inline-flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#c47d4e] to-[#8b5e3c] shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]">
          <svg className="transition-transform duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:rotate-[28deg]" viewBox="0 0 32 32" width="22" height="22" fill="none" aria-hidden>
            <circle cx="16" cy="16" r="12.5" stroke="#fff6ea" strokeWidth="1.5" opacity="0.5" />
            <polygon points="16,4.5 18.8,15 16,13.4 13.2,15" fill="#fff6ea" />
            <polygon points="16,27.5 18.8,17 16,18.6 13.2,17" fill="#fff6ea" opacity="0.55" />
            <circle cx="16" cy="16" r="1.9" fill="#fff6ea" />
          </svg>
          <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-aurora-400 ring-2 ring-[#2a1d15]" aria-hidden />
        </span>
        <span className="hidden text-[13.5px] font-semibold tracking-[-0.005em] sm:inline">Ask Strategist</span>
      </button>
    )}

    {/* Backdrop - overlay mode */}
    {mobileOpen && (
      <button
        aria-label="Close Strategist chat"
        onClick={() => setMobileOpen(false)}
        className="xl:hidden fixed inset-0 z-40 bg-ink/50 backdrop-blur-sm"
      />
    )}

    <aside
      ref={asideRef}
      style={{ width: railWidth, maxWidth: "min(94vw, 520px)" }}
      className={cn(
        // h-full + min-h-0 fills the parent column exactly; overflow-hidden so
        // only the inner messages region scrolls. Locked into the flex shell,
        // never moves when the main pane scrolls.
        "bg-paper-soft shrink-0 border-l border-polaris-500/10 dark:border-polaris-500/10 flex flex-col min-h-0 overflow-hidden text-ink",
        // Desktop (xl+): static column. Below xl: fixed right overlay drawer.
        "fixed inset-y-0 right-0 z-50 h-[100dvh] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]",
        "xl:static xl:translate-x-0 xl:z-auto xl:relative",
        !resizing && "xl:transition-[width] xl:duration-300",
        mobileOpen ? "translate-x-0" : "translate-x-full xl:translate-x-0",
      )}
    >
      <RailResizeHandle
        width={railWidth}
        onResize={applyRailWidth}
        onResizeStart={() => setResizing(true)}
        onResizeEnd={() => setResizing(false)}
        resizing={resizing}
      />
      <Header
        pathLabel={pathLabel}
        onClose={() => {
          // Below xl the X just closes the overlay; on desktop it hides the rail.
          if (typeof window !== "undefined" && window.matchMedia("(max-width: 1279px)").matches) {
            setMobileOpen(false);
            return;
          }
          localStorage.setItem("polaris.agentOpen", "false");
          document.documentElement.dataset.agentOpen = "false";
        }}
      />

      {/* ─── Mission control: sync status + focus + insight ─── */}
      {roadmapState.doc ? (
        <div className="px-3 pb-2">
          <details className="group rounded-2xl bg-polaris-500/[0.06] ring-1 ring-inset ring-polaris-500/15">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-[11px] text-ink-dim marker:hidden">
              <span className="relative flex h-2 w-2 shrink-0" aria-hidden>
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-aurora-400 opacity-50" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-aurora-400" />
              </span>
              <span className="min-w-0 flex-1 truncate">
                <span className="font-semibold text-ink">{focusNode?.title ?? "Roadmap context"}</span>
                {focusNode ? ` · ${focusNode.progress}%` : ""}
              </span>
              <span className="text-[10.5px] text-ink-muted">Roadmap</span>
              <svg className="transition-transform group-open:rotate-180" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M6 9l6 6 6-6" />
              </svg>
            </summary>
            <div className="space-y-1.5 border-t border-polaris-500/10 p-1.5">
              <div className="px-1.5 pt-0.5">
                <SyncStatusRow lastSyncAt={roadmapState.lastSyncAt} eventCount={roadmapState.events.length} />
              </div>
              {focusNode && (
                <FocusCard
                  node={focusNode}
                  isSelected={!!selectedNode}
                  phaseLabel={roadmapState.doc.phases[focusNode.phase] ?? `Phase ${focusNode.phase + 1}`}
                  onClear={selectedNode ? () => roadmapStore.selectNode(null, { silent: true }) : undefined}
                />
              )}

              {applied ? (
            <div className="rounded-xl px-3 py-2 bg-aurora-400/15 ring-1 ring-inset ring-aurora-400/40 text-[11.5px] text-ink leading-snug">
              <span className="font-bold text-aurora-700 dark:text-aurora-200">Roadmap updated:</span> {applied}
            </div>
          ) : insight && (
            <div className={cn(
              "rounded-xl px-3 py-2 ring-1 ring-inset text-[11.5px] leading-snug",
              insight.tone === "warn" ? "bg-nova-400/10 ring-nova-400/30 text-ink" :
              insight.tone === "good" ? "bg-aurora-400/10 ring-aurora-400/30 text-ink" :
              "bg-polaris-500/[0.06] ring-polaris-500/15 text-ink-dim",
            )}>
              <div className="flex items-start gap-2">
                <span className="mt-0.5 shrink-0">{insight.tone === "warn" ? "⚠" : insight.tone === "good" ? "✦" : "ℹ"}</span>
                <span className="flex-1">{insight.text}</span>
              </div>
              {insight.applyReason && (
                <button
                  onClick={() => void applyInsight(insight.applyReason!)}
                  disabled={applyBusy}
                  className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-paper text-ink px-2.5 py-1 text-[10.5px] font-bold hover:bg-polaris-100 transition-colors disabled:opacity-50"
                >
                  {applyBusy ? (
                    <><span className="h-2.5 w-2.5 rounded-full border border-ink/30 border-t-ink animate-spin" /> Applying…</>
                  ) : (
                    <>Apply to roadmap →</>
                  )}
                </button>
              )}
            </div>
              )}
            </div>
          </details>
        </div>
      ) : contextChips.length > 0 && (
        <div className="px-4 py-2 border-b border-polaris-500/10 flex items-center gap-2 overflow-x-auto">
          {contextChips.map(c => <Tag key={c}>{c}</Tag>)}
        </div>
      )}

      <div ref={scroller} className="polaris-scrollbar flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-4">
        {messages.length === 0 ? (
          <EmptyState prompts={quickPrompts} onPick={send} disabled={streaming} />
        ) : (
          <div className="space-y-6">
            {messages.map((m, i) => (
              <ChatTurn
                key={m.id}
                role={m.role === "user" ? "user" : "agent"}
                text={m.text ?? ""}
                sources={(m.sources ?? []).map((s) => ({ label: s.label, uri: s.uri, kind: s.kind }))}
                tone="rail"
                streaming={streaming && i === messages.length - 1}
              />
            ))}
            {thinking && streaming && <ThinkingRow label={thinking} tone="rail" />}
          </div>
        )}
      </div>

      <div className="px-3 pb-3 pt-1">
        <ChatComposer
          tone="rail"
          value={draft}
          onChange={setDraft}
          onSend={() => send()}
          onStop={stop}
          streaming={streaming}
          placeholder="Ask about your path"
          modes={MODES}
          mode={mode}
          setMode={setMode}
          defaultMode="general"
          settings={
            <SpeedPicker tone="rail" value={routeMode} onChange={setRouteMode} />
          }
          footnote="Grounded in your profile, roadmap and cited sources."
        />
      </div>
      {quota && <QuotaModal quota={quota} onClose={() => setQuota(null)} />}
    </aside>
    </>
  );
}

// ─── pieces ─────────────────────────────────────────────────────────────────

/** "Synced with Roadmap · updated Xs ago" with a live pulse. */
function SyncStatusRow({ lastSyncAt, eventCount }: { lastSyncAt: number | null; eventCount: number }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 30_000);
    return () => clearInterval(t);
  }, []);
  const ago = lastSyncAt ? Math.max(0, Math.round((Date.now() - lastSyncAt) / 1000)) : null;
  const agoLabel =
    ago === null ? "live" :
    ago < 60 ? "just now" :
    ago < 3600 ? `${Math.round(ago / 60)}m ago` :
    `${Math.round(ago / 3600)}h ago`;
  return (
    <div className="flex items-center gap-1.5 text-[10px] font-mono text-ink-muted">
      <span className="relative flex h-1.5 w-1.5">
        <span className="absolute inline-flex h-full w-full rounded-full bg-aurora-400 opacity-60 animate-ping" />
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-aurora-400" />
      </span>
      Synced with Roadmap · updated {agoLabel}
      {eventCount > 0 && <span className="ml-auto text-ink-muted">{eventCount} event{eventCount === 1 ? "" : "s"}</span>}
    </div>
  );
}

/** Focused-node context card with an animated connection glow. */
function FocusCard({
  node, isSelected, phaseLabel, onClear,
}: {
  node: { title: string; branchCategory: string; status: string; priority: string; progress: number; completionCriteria: string };
  isSelected: boolean;
  phaseLabel: string;
  onClear?: () => void;
}) {
  const r = 14;
  const c = 2 * Math.PI * r;
  return (
    <div className={cn(
      "relative rounded-xl p-[1.5px] overflow-hidden",
      isSelected && "animate-pulse [animation-duration:3s]",
    )}>
      {/* animated gradient border = the "connected glow" */}
      <div className={cn(
        "absolute inset-0",
        isSelected
          ? "bg-gradient-to-r from-polaris-400 via-nova-400 to-aurora-400 opacity-70"
          : "bg-polaris-500/[0.06]",
      )} />
      <div className="relative rounded-[10.5px] bg-paper-card px-3 py-2.5">
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <div className="text-[9.5px] uppercase tracking-[0.18em] font-bold text-polaris-700 dark:text-polaris-300 flex items-center gap-1.5">
              {isSelected ? "Focused on this node" : "Current mission"}
              {isSelected && (
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-polaris-400 opacity-75 animate-ping" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-polaris-400" />
                </span>
              )}
            </div>
            <div className="text-[12.5px] font-semibold text-ink truncate mt-0.5">{node.title}</div>
            <div className="text-[10px] font-mono text-ink-muted mt-0.5 truncate">
              {node.branchCategory} · {phaseLabel} · {node.status} · {node.priority} priority
            </div>
          </div>
          {/* progress ring */}
          <span className="relative h-9 w-9 shrink-0">
            <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90">
              <circle cx="18" cy="18" r={r} fill="none" strokeWidth="3" className="stroke-polaris-500/15" />
              <circle
                cx="18" cy="18" r={r} fill="none" strokeWidth="3" strokeLinecap="round"
                strokeDasharray={c} strokeDashoffset={c - (c * node.progress) / 100}
                className="stroke-polaris-400 transition-all duration-700"
              />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-[8.5px] font-mono font-bold text-ink-dim">
              {node.progress}%
            </span>
          </span>
          {onClear && (
            <button onClick={onClear} aria-label="Clear focus" className="shrink-0 text-ink-muted hover:text-ink p-1 -mr-1 transition-colors">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Header({ pathLabel, onClose }: { pathLabel: string; onClose: () => void }) {
  return (
    <div className="flex items-center gap-2.5 px-3 pb-2 pt-3">
      <PolarisGlyph size={30} tone="rail" />
      <div className="min-w-0 flex-1">
        <div className="font-serif text-[15px] font-bold leading-none tracking-[-0.01em] text-ink">Strategist</div>
        <div className="mt-1 truncate text-[11.5px] text-ink-muted">{pathLabel}</div>
      </div>
      <button onClick={onClose} aria-label="Close" className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-dim transition-colors hover:bg-polaris-500/[0.08] hover:text-ink">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12 M18 6L6 18"/></svg>
      </button>
    </div>
  );
}

function EmptyState({ prompts, onPick, disabled }: { prompts: string[]; onPick: (q: string) => void; disabled: boolean }) {
  return (
    <div className="flex min-h-full flex-col justify-end gap-4 pb-2">
      <div>
        <div className="font-serif text-[19px] font-bold leading-snug tracking-[-0.015em] text-ink">How can I help with your plan?</div>
        <p className="mt-1.5 text-[13px] leading-relaxed text-ink-dim">
          I read your profile, roadmap and deadlines, and I cite what I use.
        </p>
      </div>
      <div className="grid gap-1.5">
        {prompts.slice(0, 4).map((q) => (
          <button
            key={q}
            onClick={() => onPick(q)}
            disabled={disabled}
            className="group flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-[13px] text-ink-dim ring-1 ring-inset ring-polaris-500/15 transition-colors hover:bg-polaris-500/[0.08] hover:text-ink disabled:opacity-50"
          >
            <span className="min-w-0">{q}</span>
            <svg className="shrink-0 text-ink-muted transition-transform duration-200 group-hover:translate-x-0.5" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </button>
        ))}
      </div>
    </div>
  );
}

function loadCachedThread(): StrategistMessage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StrategistMessage[]) : [];
  } catch { return []; }
}

function withLastAgent(m: StrategistMessage[], fn: (msg: StrategistMessage) => StrategistMessage) {
  if (m.length === 0) return m;
  const last = m[m.length - 1];
  if (last.role !== "agent") return m;
  return [...m.slice(0, -1), fn(last)];
}

async function consumeSse(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  onChunk: (c: StrategistChunk) => void,
) {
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
        try {
          const data = JSON.parse(line.slice(5).trim()) as StrategistChunk;
          onChunk(data);
        } catch { /* ignore malformed line */ }
      }
    }
  }
}

/* ─── Resize handle for the right-side rail ─── */
function RailResizeHandle({
  width, onResize, onResizeStart, onResizeEnd, resizing,
}: {
  width: number;
  onResize: (px: number) => void;
  onResizeStart: () => void;
  onResizeEnd: () => void;
  resizing: boolean;
}) {
  function onPointerDown(e: React.PointerEvent) {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = width;
    onResizeStart();
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    function onMove(ev: PointerEvent) {
      // Dragging LEFT increases width (handle is on the rail's left edge).
      const delta = startX - ev.clientX;
      onResize(startWidth + delta);
    }
    function onUp() {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      onResizeEnd();
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  return (
    <div
      onPointerDown={onPointerDown}
      onDoubleClick={() => onResize(380)}
      role="separator"
      aria-orientation="vertical"
      title="Drag to resize · double-click to reset"
      className="group absolute top-0 left-0 hidden h-full w-1.5 cursor-col-resize select-none z-20 items-center justify-center xl:flex"
    >
      <span
        className={cn(
          "h-full w-px transition-all duration-200",
          resizing
            ? "bg-polaris-400 w-[2px]"
            : "bg-polaris-500/15 group-hover:bg-polaris-400 group-hover:w-[2px]",
        )}
      />
    </div>
  );
}
