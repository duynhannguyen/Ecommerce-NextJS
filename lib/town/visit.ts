import * as z from "zod";
import { toVnInput } from "@/lib/vn-time";

/** A tab that stays open for a day is not a visit of a day. */
export const MAX_SECONDS = 4 * 60 * 60;
export const MAX_ADDED = 999;

export const VisitSchema = z.object({
  id: z.string().uuid(),
  seconds: z.number().int().min(0).max(MAX_SECONDS),
  added: z.number().int().min(0).max(MAX_ADDED),
});

/** Counts the time that the tab is on the screen. Times in milliseconds. */
export function createVisitClock() {
  let counted = 0;
  let shownAt: number | null = null;
  return {
    show(now: number) {
      shownAt ??= now;
    },
    hide(now: number) {
      if (shownAt !== null) counted += now - shownAt;
      shownAt = null;
    },
    seconds(now: number) {
      const running = shownAt === null ? 0 : now - shownAt;
      return Math.min(MAX_SECONDS, Math.floor((counted + running) / 1000));
    },
  };
}

export type VisitRow = {
  userId: string | null;
  startedAt: Date;
  seconds: number;
  added: number;
};
export type TownDay = {
  /** "2027-01-02", in Vietnam time. */
  day: string;
  visits: number;
  medianSeconds: number;
  added: number;
};

const vnDay = (date: Date) => toVnInput(date).slice(0, 10);

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Of the customers whose first visit is a week old, the share that came on
 * another day of that week. Null when there is nobody to count.
 */
function returnRate(rows: VisitRow[], now: Date): number | null {
  const visits = new Map<string, Date[]>();
  for (const { userId, startedAt } of rows) {
    if (userId === null) continue;
    visits.set(userId, [...(visits.get(userId) ?? []), startedAt]);
  }
  let counted = 0;
  let returned = 0;
  visits.forEach((dates) => {
    const first = dates.reduce((a, b) => (b < a ? b : a));
    if (now.getTime() - first.getTime() < WEEK_MS) return;
    counted++;
    const again = dates.some(
      (date) =>
        vnDay(date) !== vnDay(first) &&
        date.getTime() - first.getTime() <= WEEK_MS,
    );
    if (again) returned++;
  });
  return counted === 0 ? null : returned / counted;
}

/** The newest day first. */
export function townStats(
  rows: VisitRow[],
  now: Date,
): { days: TownDay[]; returnRate: number | null } {
  const byDay = new Map<string, VisitRow[]>();
  for (const row of rows) {
    const day = vnDay(row.startedAt);
    byDay.set(day, [...(byDay.get(day) ?? []), row]);
  }
  const days = Array.from(byDay, ([day, visits]) => ({
    day,
    visits: visits.length,
    medianSeconds: median(visits.map(({ seconds }) => seconds)),
    added: visits.reduce((sum, { added }) => sum + added, 0),
  })).sort((a, b) => (a.day < b.day ? 1 : -1));
  return { days, returnRate: returnRate(rows, now) };
}
