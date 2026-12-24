import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const saved = vi.hoisted(() => {
  const items = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  });
  return items;
});

import { MAX_LINES, useCartStore } from "@/lib/client-store";
import {
  holdUndo,
  releaseUndo,
  removeWithUndo,
  UNDO_MS,
  undoRemove,
  useRemovals,
} from "@/lib/undo-remove";

const store = () => useCartStore.getState();
const ids = () => store().lines.map((line) => line.variantId);
const notices = () => useRemovals.getState().list.map(({ id }) => id);

beforeEach(() => {
  vi.useFakeTimers();
  store().setPaying(false);
  store().clear();
  store().add(1, 1);
  store().add(2, 3);
  store().add(3, 1);
});
afterEach(() => {
  vi.runAllTimers();
  vi.useRealTimers();
});

test("hoàn tác trả món về đúng vị trí và số lượng", () => {
  removeWithUndo(2, "Bút");
  expect(ids()).toEqual([1, 3]);
  expect(notices()).toEqual([2]);

  expect(undoRemove(2)).toBe(true);
  expect(store().lines).toEqual([
    { variantId: 1, quantity: 1 },
    { variantId: 2, quantity: 3 },
    { variantId: 3, quantity: 1 },
  ]);
  expect(notices()).toEqual([]);
});

test.each([
  ["theo thứ tự xóa", [1, 2]],
  ["ngược thứ tự xóa", [2, 1]],
  ["món sau trước", [3, 1]],
  ["món đầu trước", [1, 3]],
])("xóa hai món rồi hoàn tác cả hai (%s)", (_name, removed) => {
  removed.forEach((id) => removeWithUndo(id, "x"));
  removed.forEach((id) => undoRemove(id));
  expect(ids()).toEqual([1, 2, 3]);
  // The other order of the two undos.
  removed.forEach((id) => removeWithUndo(id, "x"));
  [...removed].reverse().forEach((id) => undoRemove(id));
  expect(ids()).toEqual([1, 2, 3]);
});

test("Hoàn tác chỉ có tác dụng một lần", () => {
  removeWithUndo(2, "Bút");
  expect(undoRemove(2)).toBe(true);
  expect(undoRemove(2)).toBe(false);
  expect(store().lines[1]).toEqual({ variantId: 2, quantity: 3 });
});

test("khách đã thêm lại: cộng số lượng, một dòng, không quá 99", () => {
  removeWithUndo(2, "Bút");
  store().add(2, 98);
  undoRemove(2);
  expect(ids()).toEqual([1, 3, 2]);
  expect(store().lines[2]).toEqual({ variantId: 2, quantity: 99 });
});

test("giỏ đã đầy: không đẩy món khác ra ngoài", () => {
  removeWithUndo(2, "Bút");
  for (let id = 100; store().lines.length < MAX_LINES; id++) store().add(id, 1);
  const before = store().lines;
  expect(undoRemove(2)).toBe(false);
  expect(store().lines).toEqual(before);
});

test("hết 5 giây thì không hoàn tác được", () => {
  removeWithUndo(2, "Bút");
  vi.advanceTimersByTime(UNDO_MS - 1);
  expect(notices()).toEqual([2]);
  vi.advanceTimersByTime(1);
  expect(notices()).toEqual([]);
  expect(undoRemove(2)).toBe(false);
  expect(ids()).toEqual([1, 3]);
});

test("đang giữ nút Hoàn tác thì chưa mất; thả ra thì đếm lại", () => {
  removeWithUndo(2, "Bút");
  holdUndo(2);
  vi.advanceTimersByTime(UNDO_MS * 3);
  expect(notices()).toEqual([2]);
  releaseUndo(2);
  vi.advanceTimersByTime(UNDO_MS);
  expect(notices()).toEqual([]);
  // A release after the end must not bring anything back.
  releaseUndo(2);
  expect(notices()).toEqual([]);
});

describe("sau khi giỏ được thay", () => {
  test.each([
    ["xóa hết sau khi thanh toán", () => store().clear(), []],
    [
      "thay bằng đơn đang chờ",
      () => store().replace([{ variantId: 9, quantity: 1 }]),
      [9],
    ],
  ])("%s: hoàn tác không thêm gì", (_name, change, expected) => {
    removeWithUndo(2, "Bút");
    change();
    expect(notices()).toEqual([]);
    expect(undoRemove(2)).toBe(false);
    expect(ids()).toEqual(expected);
  });
});

test("đang thanh toán: không xóa, không hoàn tác", () => {
  removeWithUndo(1, "Sổ");
  store().setPaying(true);
  removeWithUndo(2, "Bút");
  expect(undoRemove(1)).toBe(false);
  expect(ids()).toEqual([2, 3]);
});

test("giỏ lưu trong trình duyệt không đổi dạng", () => {
  removeWithUndo(2, "Bút");
  undoRemove(2);
  expect(JSON.parse(saved.get("cart-storage")!)).toEqual({
    state: { lines: store().lines },
    version: 1,
  });
});
