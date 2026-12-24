// @vitest-environment jsdom
import { createElement, type ReactElement } from "react";
import { act } from "react-dom/test-utils";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { CartLines } from "@/components/cart/cart-items";
import UndoNotices from "@/components/cart/undo-notices";
import BuyBox from "@/components/product/buy-box";
import ReviewForm from "@/components/reviews/review-form";
import { useCartStore } from "@/lib/client-store";

vi.mock("@/server/actions/get-cart-quote", () => ({ getCartQuote: vi.fn() }));
vi.mock("@/server/actions/add-review", () => ({ addReviews: vi.fn() }));
vi.mock("next-safe-action/hooks", () => ({
  useAction: () => ({ execute: vi.fn(), status: "idle" }),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root;
let host: HTMLElement;

const show = (element: ReactElement) => act(async () => root.render(element));
const click = (element: HTMLElement) => act(async () => element.click());
const byLabel = (label: string) =>
  document.querySelector<HTMLElement>(`[aria-label="${label}"]`)!;
const lines = () => useCartStore.getState().lines;
const frame = () =>
  act(() => new Promise<void>((done) => requestAnimationFrame(() => done())));

beforeEach(() => {
  // Reduced motion: a row leaves without an animation.
  window.matchMedia = vi.fn(() => ({ matches: true })) as any;
  // The live stock does not arrive: the stock of the page counts.
  vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
  useCartStore.setState({ lines: [], paying: false });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

const buyBox = (stock: number | null) =>
  createElement(BuyBox, {
    variantId: 1,
    variantIds: [1],
    initialStock: stock,
    name: "Bút",
    price: 26000,
    coupons: [],
  });
const addButton = () =>
  Array.from(host.querySelectorAll("button")).find((button) =>
    /Thêm vào giỏ|Hết hàng/.test(button.textContent!),
  )!;

test("không thêm quá số còn lại, kể cả khi bấm nhiều lần", async () => {
  await show(buyBox(3));
  for (let i = 0; i < 5; i++) await click(byLabel("Tăng số lượng"));
  await click(addButton());
  await click(addButton());
  expect(lines()).toEqual([{ variantId: 1, quantity: 3 }]);
  expect(addButton().disabled).toBe(true);
});

test.each([
  ["hết hàng", 0, 0],
  ["giỏ đã có 99", null, 99],
  ["giỏ đã có hết số còn", 2, 2],
])("nút mua bị khóa khi %s", async (_name, stock, inCart) => {
  if (inCart) useCartStore.getState().add(1, inCart);
  await show(buyBox(stock));
  expect(addButton().disabled).toBe(true);
});

const cart = () =>
  createElement(
    "div",
    null,
    createElement(CartLines, { quote: null }),
    createElement(UndoNotices),
  );
const removeButtons = () =>
  Array.from(host.querySelectorAll<HTMLElement>("[data-remove]"));

test("xóa một dòng: focus sang dòng kế, rồi sang Hoàn tác khi hết dòng", async () => {
  useCartStore.getState().add(1, 1);
  useCartStore.getState().add(2, 2);
  await show(cart());

  await click(removeButtons()[0]);
  expect(document.activeElement).toBe(removeButtons()[0]);
  expect(host.querySelector('[role="status"]')!.textContent).toContain(
    "Đã xóa Món trong giỏ khỏi giỏ.",
  );

  await click(removeButtons()[0]);
  await frame();
  expect(document.activeElement).toBe(host.querySelector('[data-undo="2"]'));

  await click(host.querySelector<HTMLElement>('[data-undo="2"]')!);
  await frame();
  expect(lines()).toEqual([{ variantId: 2, quantity: 2 }]);
  expect(document.activeElement).toBe(removeButtons()[0]);
});

test("chọn sao là một nhóm radio thật", async () => {
  await show(createElement(ReviewForm, { productId: 1 }));
  const open = host.querySelector("button")!;
  // The trigger of the dialog is the button itself.
  expect(open.getAttribute("aria-haspopup")).toBe("dialog");
  await click(open);

  const group = document.querySelector('[role="radiogroup"]')!;
  const radios = Array.from(
    group.querySelectorAll<HTMLInputElement>("input[type=radio]"),
  );
  expect(radios.map((radio) => radio.getAttribute("aria-label"))).toEqual(
    [1, 2, 3, 4, 5].map((star) => `${star} sao`),
  );
  expect(new Set(radios.map((radio) => radio.name)).size).toBe(1);
  await click(radios[3]);
  expect(radios.map((radio) => radio.checked)).toEqual([
    false,
    false,
    false,
    true,
    false,
  ]);
});
