"use client";

/**
 * Quota pop-up for the Strategist. Two variants:
 *  - "plan": the user exhausted their per-plan message budget (HTTP 429 from
 *    /api/strategist's plan-aware rate limiter) - offers an upgrade.
 *  - "ai": the underlying model is temporarily rate-limited / over quota
 *    (e.g. provider 429) - it's not the user's fault, just retry.
 */

import { Btn, Icon } from "./ui";
import { useSession } from "@/components/SessionProvider";

/**
 * `topTier` marks a budget that no upgrade can raise: the Elite plan, and the
 * public demo (which runs as Elite). Offering "Upgrade plan" there would send
 * an Elite user to a checkout for the plan they already have.
 */
export type QuotaState = { kind: "plan" | "ai"; resetHint?: string; topTier?: boolean };

export function QuotaModal({ quota, onClose }: { quota: QuotaState; onClose: () => void }) {
  const { data: session } = useSession();
  const isPlan = quota.kind === "plan";
  const canUpgrade = isPlan && !quota.topTier && session?.user?.plan !== "elite";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 backdrop-blur-sm p-6" onClick={onClose} role="dialog" aria-modal="true">
      <div className="bg-paper-card rounded-2xl shadow-pop max-w-[420px] w-full p-6" onClick={(e) => e.stopPropagation()}>
        <div className={`h-10 w-10 rounded-xl inline-flex items-center justify-center mb-3 ${isPlan ? "bg-polaris-100 text-polaris-600" : "bg-[#FBEFE2] text-nova-600"}`}>
          <Icon.bolt size={18} />
        </div>
        <div className="font-serif text-[20px] font-bold tracking-tight text-ink leading-tight">
          {isPlan ? "You've reached your message limit" : "Strategist is over capacity"}
        </div>
        <p className="text-[13px] text-ink-dim mt-2 leading-relaxed">
          {isPlan ? (
            <>You&apos;ve used all your Strategist messages for now{quota.resetHint ? <> - your limit resets {quota.resetHint}</> : ""}.{" "}
              {canUpgrade
                ? "Upgrade your plan for a higher limit and priority access."
                : "Your conversation and roadmap are saved, so you can pick up where you left off."}</>
          ) : (
            <>The Strategist&apos;s AI is temporarily rate-limited{quota.resetHint ? <> - try again {quota.resetHint}</> : " - please try again in a moment"}. Your messages and roadmap are unaffected.</>
          )}
        </p>
        <div className="mt-5 flex items-center justify-end gap-2">
          {canUpgrade && (
            <a href="/billing" className="inline-flex items-center justify-center rounded-lg font-medium transition-colors duration-100 h-9 px-3.5 text-[13px] bg-ink text-paper hover:bg-polaris-700">
              Upgrade plan
            </a>
          )}
          <Btn variant={canUpgrade ? "ghost" : "primary"} onClick={onClose}>{canUpgrade ? "Not now" : "Got it"}</Btn>
        </div>
      </div>
    </div>
  );
}

/**
 * The human message from a failed API response. Routes answer `{ error }` as
 * JSON; showing the raw body would put `{"error":...}` in a chat bubble.
 */
export async function readErrorMessage(res: Response, fallback: string): Promise<string> {
  const body = await res.text().catch(() => "");
  if (!body) return fallback;
  try {
    const parsed = JSON.parse(body) as { error?: unknown };
    return typeof parsed.error === "string" && parsed.error ? parsed.error : fallback;
  } catch {
    return body.length < 300 ? body : fallback;
  }
}

/** Build a human "in ~N min" hint from an X-RateLimit-Reset header (unix seconds). */
export function resetHintFrom(header: string | null): string | undefined {
  if (!header) return undefined;
  const resetMs = parseInt(header, 10) * 1000;
  if (!Number.isFinite(resetMs)) return undefined;
  const mins = Math.max(1, Math.ceil((resetMs - Date.now()) / 60000));
  return `in ~${mins} min`;
}
