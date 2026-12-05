/** Cookie shape for the demo visitor id; safe to import from middleware. */
export const DEMO_VISITOR_COOKIE = "polaris_demo_visitor";
export const DEMO_VISITOR_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

const VISITOR_RX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function isDemoVisitorId(value: string | undefined | null): value is string {
  return typeof value === "string" && VISITOR_RX.test(value);
}
