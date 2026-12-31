// @vitest-environment jsdom
import { createElement } from "react";
import { act } from "react-dom/test-utils";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";
import { useRoomStock } from "@/components/town/use-room-stock";
import { layoutRooms } from "@/lib/town/shelves";
import { isSoldOut, roomSpots, stockBatches } from "@/lib/town/stock";
import { many, product } from "./helpers/town";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const variant = (id: number, stock: number | null) => ({
  id,
  label: "",
  color: "#000000",
  stock,
  images: [],
});
afterEach(() => vi.unstubAllGlobals());

test("120 phân loại thành 3 lượt hỏi, không trùng id", () => {
  const ids = Array.from({ length: 120 }, (_, i) => i + 1);
  const batches = stockBatches([...ids, 1, 2]);
  expect(batches.map((batch) => batch.length)).toEqual([50, 50, 20]);
  expect(batches.flat()).toEqual(ids);
  expect(stockBatches([])).toEqual([]);
});

test("hết hàng chỉ khi mọi phân loại đều hết; tồn null là còn hàng", () => {
  const of = (...stocks: (number | null)[]) =>
    product(1, "sach", { variants: stocks.map((s, i) => variant(i + 1, s)) });
  expect(isSoldOut(of(0, 0), {})).toBe(true);
  expect(isSoldOut(of(0, 2), {})).toBe(false);
  expect(isSoldOut(of(0, null), {})).toBe(false);
});

test("số mới thắng số của trang; thiếu số mới thì dùng số của trang", () => {
  const one = product(1, "sach", { variants: [variant(1, 5)] });
  expect(isSoldOut(one, { 1: 0 })).toBe(true);
  expect(isSoldOut(one, { 2: 0 })).toBe(false);
});

test("phòng có chỗ cho từng món, chủ tiệm, cửa ra, và cửa sau nếu có", () => {
  const [first, second] = layoutRooms(many(61));
  const kinds = (room: typeof first) =>
    roomSpots(room, {}).map(({ interaction }) => interaction.kind);
  expect(kinds(first).filter((kind) => kind === "product")).toHaveLength(60);
  expect(kinds(first)).toEqual(
    expect.arrayContaining(["keeper", "exit", "room"]),
  );
  expect(kinds(second)).not.toContain("room");
  expect(
    roomSpots(second, { 610: 0 }).find((s) => s.interaction.kind === "product"),
  ).toMatchObject({ interaction: { soldOut: true } });
});

test("một lượt hỏi lỗi vẫn giữ kết quả của lượt khác, và hỏi lần lượt", async () => {
  let running = 0;
  let most = 0;
  const fetchMock = vi.fn(async (url: string) => {
    most = Math.max(most, ++running);
    await Promise.resolve();
    running--;
    if (url.includes("=510,")) throw new TypeError("offline");
    return Response.json({ stock: { 10: 7 } });
  });
  vi.stubGlobal("fetch", fetchMock);
  let live: Record<string, number | null> = {};
  const products = many(60);
  const Probe = () => {
    live = useRoomStock(products);
    return null;
  };
  const root: Root = createRoot(document.createElement("div"));
  await act(async () => root.render(createElement(Probe)));
  await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  await act(async () => {});
  expect(live).toEqual({ 10: 7 });
  expect(most).toBe(1);
  await act(async () => root.unmount());
});
