/** Chart bars by calendar day in Vietnam, on any server or browser. */
export type ChartItem = { date: Date; revenue: number };

const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** A number that grows by one at each midnight in Vietnam. */
const dayOf = (date: Date) =>
  Date.parse(dayFormat.format(date)) / (24 * 60 * 60_000);

/** `bars` periods of `days` days each. The last one ends today. */
function chart(
  items: ChartItem[],
  now: Date,
  bars: number,
  days: number,
  label: (ago: number) => string
) {
  const result = Array.from({ length: bars }, (_, i) => ({
    date: label(bars - 1 - i),
    revenue: 0,
  }));
  const today = dayOf(now);
  for (const item of items) {
    const ago = Math.floor((today - dayOf(item.date)) / days);
    if (ago >= 0 && ago < bars) result[bars - 1 - ago].revenue += item.revenue;
  }
  return result;
}

export const weeklyChart = (items: ChartItem[], now: Date) =>
  chart(items, now, 7, 1, (ago) =>
    ago === 0 ? "Hôm nay" : ago === 1 ? "Hôm qua" : `${ago} ngày trước`
  );

export const monthlyChart = (items: ChartItem[], now: Date) =>
  chart(items, now, 4, 7, (ago) =>
    ago === 0 ? "Tuần này" : ago === 1 ? "Tuần trước" : `${ago} tuần trước`
  );
