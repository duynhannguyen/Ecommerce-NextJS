import { afterEach, describe, expect, test, vi } from "vitest";
import { monthlyChart, weeklyChart } from "@/app/dashboard/analytics/chart-data";

afterEach(() => vi.unstubAllEnvs());

/** A time on the Vietnam clock. */
const vn = (text: string) => new Date(`${text}+07:00`);
const now = vn("2026-03-10T12:00:00");
const DAY = 24 * 60 * 60_000;
const revenues = (chart: { revenue: number }[]) =>
  chart.map((bar) => bar.revenue);
const sum = (chart: { revenue: number }[]) =>
  revenues(chart).reduce((a, b) => a + b, 0);

describe.each(["UTC", "America/Los_Angeles", "Asia/Ho_Chi_Minh"])(
  "TZ=%s",
  (zone) => {
    test("23:30 và 00:30 giờ Việt Nam thuộc hai ngày khác nhau", () => {
      vi.stubEnv("TZ", zone);
      const chart = weeklyChart(
        [
          { date: vn("2026-03-08T23:30:00"), revenue: 1 },
          { date: vn("2026-03-09T00:30:00"), revenue: 2 },
          { date: vn("2026-03-10T00:30:00"), revenue: 4 },
        ],
        now
      );

      expect(revenues(chart)).toEqual([0, 0, 0, 0, 1, 2, 4]);
    });
  }
);

test("tuần: 7 ngày tính cả hôm nay", () => {
  const items = Array.from({ length: 9 }, (_, i) => ({
    date: new Date(now.getTime() - i * DAY),
    revenue: 1,
  }));
  const chart = weeklyChart(items, now);

  expect(chart.map((bar) => bar.date)).toEqual([
    "6 ngày trước",
    "5 ngày trước",
    "4 ngày trước",
    "3 ngày trước",
    "2 ngày trước",
    "Hôm qua",
    "Hôm nay",
  ]);
  expect(revenues(chart)).toEqual([1, 1, 1, 1, 1, 1, 1]);
});

test("bốn tuần không chồng, không hở: mỗi ngày tính đúng một lần", () => {
  expect(monthlyChart([], now).map((bar) => bar.date)).toEqual([
    "3 tuần trước",
    "2 tuần trước",
    "Tuần trước",
    "Tuần này",
  ]);
  for (let daysAgo = 0; daysAgo < 35; daysAgo++) {
    // Both ends of the day, on the Vietnam clock.
    for (const time of ["00:00:00", "23:59:59"]) {
      const day = new Date(Date.UTC(2026, 2, 10 - daysAgo))
        .toISOString()
        .slice(0, 10);
      const chart = monthlyChart(
        [{ date: vn(`${day}T${time}`), revenue: 1 }],
        now
      );
      expect(sum(chart), `${daysAgo} ${time}`).toBe(daysAgo < 28 ? 1 : 0);
      if (daysAgo < 28) {
        expect(chart[3 - Math.floor(daysAgo / 7)].revenue).toBe(1);
      }
    }
  }
});
