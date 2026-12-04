/**
 * Demo dates are authored as offsets from today, not as calendar dates.
 *
 * Fixed dates in a seeded demo go stale: a test day written as "2026-07-25"
 * is months overdue by winter, so the deadline board, booking slots and
 * reminders all read as broken. Offsets keep the demo in its intended state
 * whenever it is opened.
 */

const DAY_MS = 86_400_000;

function shifted(offsetDays: number, now: Date): Date {
  return new Date(now.getTime() + offsetDays * DAY_MS);
}

/** A calendar day (YYYY-MM-DD) `offsetDays` from today. */
export function demoDay(offsetDays: number, now: Date = new Date()): string {
  return shifted(offsetDays, now).toISOString().slice(0, 10);
}

/** An ISO timestamp on the day `offsetDays` from today, at `hourUtc`:00 UTC. */
export function demoAt(offsetDays: number, hourUtc: number, now: Date = new Date()): string {
  const day = shifted(offsetDays, now);
  day.setUTCHours(hourUtc, 0, 0, 0);
  return day.toISOString();
}
