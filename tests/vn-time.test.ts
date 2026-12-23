import { describe, expect, test } from "vitest";
import { formatVn, parseVnDateTime, toVnInput } from "@/lib/vn-time";

describe("giờ Việt Nam", () => {
  test("datetime-local là giờ Việt Nam (UTC+7)", () => {
    expect(parseVnDateTime("2026-12-24T20:00")!.toISOString()).toBe(
      "2026-12-24T13:00:00.000Z"
    );
    expect(parseVnDateTime("2027-01-01T03:30")!.toISOString()).toBe(
      "2026-12-31T20:30:00.000Z"
    );
  });

  test.each([
    "abc",
    "",
    "2026-12-24",
    "2026-02-31T10:00",
    "2026-13-01T10:00",
    "2026-12-24T24:00",
    "2026-12-24T10:60",
    "0026-12-24T10:00",
    "2026-12-24T20:00Z",
  ])("từ chối %j, không tự dời ngày", (value) =>
    expect(parseVnDateTime(value)).toBeNull()
  );

  test("đổi ngược về ô nhập và chữ hiển thị", () => {
    const date = new Date("2026-12-24T13:00:00.000Z");
    expect(toVnInput(date)).toBe("2026-12-24T20:00");
    expect(formatVn(date)).toBe("20:00, 24/12/2026");
  });
});
