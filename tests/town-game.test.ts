// @vitest-environment jsdom
import { createElement } from "react";
import { act } from "react-dom/test-utils";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useTown } from "@/components/town/store";
import TownGame from "@/components/town/town-game";
import { useCartStore } from "@/lib/client-store";
import { assignShops } from "@/lib/town/shops";
import { cat, product } from "./helpers/town";

// No server here: the visitor is a guest.
vi.mock("@/server/actions/enter-town", () => ({
  enterTown: async () => ({ data: { me: null } }),
}));
vi.mock("@/server/actions/town", () => ({}));
// jsdom has no WebGL: only the HTML around the 3D view is under test.
vi.mock("@react-three/fiber", () => ({ Canvas: () => null }));
vi.mock("@/components/town/scene/world", () => ({ default: () => null }));
vi.mock("@/components/town/scene/quality", () => ({ default: () => null }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/town",
}));

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const beacon = vi.fn((_url: string, _body: Blob) => true);
let root: Root;
let host: HTMLElement;

const data = {
  shops: assignShops([cat("sach")], [product(1)]),
  newest: [],
  banners: [],
  onLost: () => {},
};
const enter = () => act(async () => root.render(createElement(TownGame, data)));
const leave = () => act(async () => root.render(null));
/** jsdom's Blob has no text(). */
const read = (blob: Blob) =>
  new Promise<any>((done) => {
    const reader = new FileReader();
    reader.onload = () => done(JSON.parse(String(reader.result)));
    reader.readAsText(blob);
  });
const reports = () =>
  Promise.all(beacon.mock.calls.map(([, body]) => read(body)));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-02T03:00:00Z") });
  window.matchMedia = vi.fn(() => ({ matches: false })) as any;
  Object.defineProperty(navigator, "sendBeacon", {
    value: beacon,
    configurable: true,
  });
  beacon.mockClear();
  localStorage.setItem("town-intro", "1");
  useCartStore.setState({ lines: [], cartOpen: false });
  useTown.setState({ scene: { kind: "street" }, panel: null });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.useRealTimers();
});

test("quay lại phố thì bảng cũ đã đóng, kể cả khi món đó không còn", async () => {
  useTown.setState({ panel: { kind: "product", slug: "da-an" } });
  await enter();
  expect(useTown.getState().panel).toBeNull();
  expect(document.querySelector('[role="dialog"]')).toBeNull();
});

test("xem trang sản phẩm rồi quay lại vẫn là một lượt; món thêm được cộng", async () => {
  await enter();
  await act(async () => useCartStore.getState().add(1, 2));
  vi.setSystemTime(new Date("2027-01-02T03:01:00Z"));
  await leave();
  vi.setSystemTime(new Date("2027-01-02T03:05:00Z"));
  await enter();
  vi.setSystemTime(new Date("2027-01-02T03:05:30Z"));
  await leave();
  const all = await reports();
  expect(new Set(all.map(({ id }) => id)).size).toBe(1);
  expect(all[all.length - 1]).toMatchObject({ seconds: 90, added: 2 });
});

test("rời phố hơn 30 phút thì là lượt mới", async () => {
  await enter();
  await leave();
  const [{ id }] = await reports();
  beacon.mockClear();
  vi.setSystemTime(new Date("2027-01-02T03:31:00Z"));
  await enter();
  const [again] = await reports();
  expect(again.id).not.toBe(id);
  expect(again).toMatchObject({ seconds: 0, added: 0 });
});
