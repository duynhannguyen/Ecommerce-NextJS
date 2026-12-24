/** Vietnam time is UTC+7 all year: there is no summer time. */
const OFFSET_MS = 7 * 60 * 60 * 1000;

/** The value of a datetime-local field, in Vietnam time. */
export const toVnInput = (date: Date) =>
  new Date(date.getTime() + OFFSET_MS).toISOString().slice(0, 16);

/** "2026-12-24T20:00" in Vietnam time, or null when there is no such time. */
export function parseVnDateTime(local: string): Date | null {
  const match = local.match(/^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)$/);
  if (!match) return null;
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  const date = new Date(
    Date.UTC(year, month - 1, day, hour, minute) - OFFSET_MS
  );
  // Date moves 31/02 to March. Such a value does not come back the same.
  return toVnInput(date) === local ? date : null;
}

/** "20:00, 24/12/2026" */
export function formatVn(date: Date) {
  const [day, time] = toVnInput(date).split("T");
  return `${time}, ${day.split("-").reverse().join("/")}`;
}
