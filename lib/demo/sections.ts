/**
 * Sections of the public /demo workspace served by app/demo/[section].
 * Shared with the middleware so an unknown section gets a real 404 status:
 * the demo's loading screen starts streaming before the page can call
 * notFound(), which would otherwise answer 200 with not-found content.
 */
export const DEMO_SECTIONS = [
  "strategist", "deadlines", "universities", "resources", "action-lab", "passport",
  "achievements", "cohort", "affordability", "connections", "partners", "consultants",
  "community", "family", "bookings", "billing", "transactions", "settings",
] as const;

/** Paths under /demo that exist but are not [section] pages. */
const OTHER_DEMO_ROUTES = ["roadmap", "notices"];

const KNOWN = new Set<string>([...DEMO_SECTIONS, ...OTHER_DEMO_ROUTES]);

/** True for /demo/<segment> where <segment> is not a demo page. */
export function isUnknownDemoSection(pathname: string): boolean {
  const match = /^\/demo\/([^/]+)\/?$/.exec(pathname);
  return match !== null && !KNOWN.has(decodeURIComponent(match[1]));
}
