import { expect, test } from "vitest";
import { LOW_STOCK, stockView } from "@/lib/stock";

test("tồn null: chưa theo dõi, vẫn còn hàng", () => {
  expect(stockView(null)).toEqual({ level: "in", label: "Còn hàng" });
});

test("trên 5 thì còn hàng, từ 5 trở xuống thì sắp hết", () => {
  expect(LOW_STOCK).toBe(5);
  expect(stockView(6).label).toBe("Còn hàng");
  expect(stockView(5)).toEqual({ level: "low", label: "Còn 5" });
  expect(stockView(1)).toEqual({ level: "low", label: "Còn 1" });
});

test("tồn 0 thì hết hàng", () => {
  expect(stockView(0)).toEqual({ level: "out", label: "Hết hàng" });
});
