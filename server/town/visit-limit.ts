import "server-only";

/**
 * Reports that one address can send in a minute. A tab sends one or two, and a
 * whole school can share one address. The next report has the full numbers, so
 * a refused one loses nothing.
 */
export const REPORTS_A_MINUTE = 120;
const MINUTE_MS = 60_000;

/**
 * In memory: addresses are never saved. Each server counts for itself, so this
 * slows a flood down and is not an exact limit.
 */
let minute = 0;
const sent = new Map<string, number>();

export function tooManyReports(address: string, now: Date): boolean {
  const current = Math.floor(now.getTime() / MINUTE_MS);
  if (current !== minute) {
    minute = current;
    sent.clear();
  }
  const count = (sent.get(address) ?? 0) + 1;
  sent.set(address, count);
  return count > REPORTS_A_MINUTE;
}
