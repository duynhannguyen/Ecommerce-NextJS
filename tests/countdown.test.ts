import { describe, expect, test } from "vitest";
import { countdownParts } from "@/lib/countdown";
import { estimateSkew } from "@/lib/server-clock";

const at = (iso: string) => new Date(iso);

describe("countdownParts", () => {
  test("còn 2 giờ 14 phút 5 giây", () => {
    expect(
      countdownParts(at("2026-12-24T14:14:05Z"), at("2026-12-24T12:00:00Z"))
    ).toEqual({ days: 0, hours: "02", minutes: "14", seconds: "05", done: false });
  });

  test("còn 25 giờ thì có 1 ngày", () => {
    const parts = countdownParts(at("2026-12-25T13:00:00Z"), at("2026-12-24T12:00:00Z"));
    expect(parts).toMatchObject({ days: 1, hours: "01", minutes: "00", seconds: "00" });
  });

  test("đã qua giờ thì là zero, không âm", () => {
    expect(
      countdownParts(at("2026-12-24T12:00:00Z"), at("2026-12-24T15:00:00Z"))
    ).toEqual({ days: 0, hours: "00", minutes: "00", seconds: "00", done: true });
  });

  test("dưới một giây vẫn chưa xong", () => {
    const parts = countdownParts(at("2026-12-24T12:00:00.400Z"), at("2026-12-24T12:00:00Z"));
    expect(parts).toMatchObject({ seconds: "01", done: false });
  });
});

describe("estimateSkew", () => {
  test("máy khách chậm 3 giờ", () => {
    const real = Date.parse("2026-12-24T12:00:00Z");
    const threeHours = 3 * 3_600_000;
    // The request takes 200 ms, and the server answers in the middle.
    const skew = estimateSkew(real - threeHours, real - threeHours + 200, real + 100);
    expect(skew).toBe(threeHours);
  });
});
