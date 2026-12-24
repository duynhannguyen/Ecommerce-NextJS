import { expect, test } from "vitest";
import { rememberOrder, takeOrder } from "@/lib/paid-order";

function memory() {
  const items = new Map<string, string>();
  const storage = {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
  return () => storage;
}

test("chỉ xóa giỏ một lần cho đơn vừa trả", () => {
  const storage = memory();
  rememberOrder(7, storage);
  expect(takeOrder(7, storage)).toBe(true);
  expect(takeOrder(7, storage)).toBe(false);
});

test("đơn khác thì không xóa và giữ số đã lưu", () => {
  const storage = memory();
  rememberOrder(7, storage);
  expect(takeOrder(6, storage)).toBe(false);
  expect(takeOrder(7, storage)).toBe(true);
});

test("chưa lưu gì thì không xóa", () =>
  expect(takeOrder(7, memory())).toBe(false));

test("localStorage bị chặn thì không ném lỗi", () => {
  const blocked = () => {
    throw new Error("SecurityError");
  };
  expect(() => rememberOrder(7, blocked)).not.toThrow();
  expect(takeOrder(7, blocked)).toBe(false);
});
