/**
 * A private identity for one demo visitor.
 *
 * The demo promises every feature, and some features keep records: practice
 * sets, mock-exam attempts, writing tasks. Those records are keyed by user id,
 * so a shared "public-demo" id would show one visitor's exams to the next.
 * Instead the middleware gives each browser that opens /demo a random id in an
 * httpOnly cookie, and exam and practice routes accept it in place of an
 * account. Records it creates belong to that browser alone and never touch a
 * real account: the id is namespaced ("demo-…") and no account has one.
 */

import { cookies } from "next/headers";

import { DEMO_VISITOR_COOKIE, isDemoVisitorId } from "./visitor-cookie";

export { DEMO_VISITOR_COOKIE, isDemoVisitorId };

export type DemoVisitor = {
  id: string;
  name: string;
  email: null;
  role: "student";
  plan: "elite";
};

/** The demo visitor behind this request, if it carries a valid cookie. */
export async function getDemoVisitor(): Promise<DemoVisitor | null> {
  let value: string | undefined;
  try {
    value = (await cookies()).get(DEMO_VISITOR_COOKIE)?.value;
  } catch {
    return null; // outside a request scope
  }
  if (!isDemoVisitorId(value)) return null;
  // The demo is the Elite workspace: every feature, no upgrade walls.
  return { id: `demo-${value}`, name: "Demo student", email: null, role: "student", plan: "elite" };
}

export function isDemoVisitorUserId(userId: string): boolean {
  return userId.startsWith("demo-");
}
