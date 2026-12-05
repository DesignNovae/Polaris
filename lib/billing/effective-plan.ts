import type { DbUser, Plan } from "@/lib/db/collections";

/**
 * A paid term that has run out is free, whatever the stored column says.
 *
 * SSLCommerz is not a recurring processor: a payment buys a fixed term and
 * `subscription.expiresAt` is what ends it. Evaluating that here means access
 * cannot outlive the term just because no webhook happened to arrive - the old
 * failure mode was the opposite one, where an unrelated gateway event wrote
 * "free" over a paying customer.
 */
export function effectivePlan(user: Pick<DbUser, "plan" | "subscription">): Plan {
  if (user.plan === "free") return "free";
  const expiresAt = user.subscription?.expiresAt;
  if (!expiresAt) return user.plan; // manually granted, no term
  return Date.parse(expiresAt) > Date.now() ? user.plan : "free";
}

