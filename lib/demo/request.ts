/**
 * Marks a browser request as coming from the public /demo workspace.
 *
 * The demo has no session. API routes that offer a stateless demo path accept
 * requests carrying this header and meter them by IP on the shared, tight
 * "public-demo" budget instead of answering 401. The header grants nothing on
 * its own: each route decides which of its operations are safe to serve
 * anonymously, and nothing behind it reads or writes account data.
 */
export const DEMO_REQUEST_HEADER = "x-polaris-demo";

export function isDemoPath(): boolean {
  return typeof window !== "undefined" && window.location.pathname.startsWith("/demo");
}

export function demoRequestHeaders(): Record<string, string> {
  return isDemoPath() ? { [DEMO_REQUEST_HEADER]: "1" } : {};
}

/** Server side: the request came from the public demo workspace. */
export function isDemoRequest(req: Request): boolean {
  return req.headers.get(DEMO_REQUEST_HEADER) === "1";
}
