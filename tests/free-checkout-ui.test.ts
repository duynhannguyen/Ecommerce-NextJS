// @vitest-environment jsdom
import { createElement, type ReactNode } from "react";
import { act } from "react-dom/test-utils";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import CheckoutForm from "@/components/checkout/checkout-form";
import { useCartStore } from "@/lib/client-store";

const mocks = vi.hoisted(() => ({
  quote: {} as any,
  push: vi.fn(),
  placeOrder: vi.fn(),
  confirmPayment: vi.fn(),
  update: vi.fn(),
  remember: vi.fn(),
}));
const elements = {
  update: mocks.update,
  submit: async () => ({}),
  getElement: () => ({
    getValue: async () => ({
      value: {
        name: "An",
        phone: "0900000000",
        address: { line1: "1 Lê Lợi", country: "VN" },
      },
    }),
  }),
};
vi.mock("@stripe/react-stripe-js", () => ({
  Elements: ({ children }: { children: ReactNode }) => children,
  AddressElement: () => null,
  PaymentElement: () => createElement("div", { id: "card-form" }),
  useElements: () => elements,
  useStripe: () => ({ confirmPayment: mocks.confirmPayment }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
}));
vi.mock("@/lib/get-stripe", () => ({ default: async () => ({}) }));
vi.mock("@/lib/paid-order", () => ({
  rememberOrder: mocks.remember,
  takeOrder: vi.fn(),
}));
vi.mock("@/lib/use-cart-quote", () => ({
  useCartQuote: () => ({
    quote: mocks.quote,
    loading: false,
    failed: false,
    retry: vi.fn(),
  }),
}));
vi.mock("@/components/checkout/order-summary", () => ({ default: () => null }));
vi.mock("@/components/checkout/use-stripe-appearance", () => ({
  useStripeAppearance: () => ({}),
}));
vi.mock("@/server/actions/place-order", () => ({
  placeOrder: mocks.placeOrder,
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root;
let host: HTMLElement;

const quoteOf = (total: number, discount: number) => ({
  lines: [],
  subtotal: total + discount,
  discount,
  total,
  coupon: discount ? { id: "c", code: "FREE" } : null,
  couponError: null,
  canCheckout: true,
  blockReason: null,
});
const show = (quote: unknown) => {
  mocks.quote = quote;
  return act(async () => root.render(createElement(CheckoutForm)));
};
const button = () => host.querySelector<HTMLElement>('button[type="submit"]')!;

beforeEach(() => {
  vi.clearAllMocks();
  useCartStore.setState({
    lines: [{ variantId: 1, quantity: 1 }] as any,
    paying: false,
  });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

test("đơn có tiền vẫn hiện ô nhập thẻ", async () => {
  await show(quoteOf(59000, 0));
  expect(host.querySelector("#card-form")).not.toBeNull();
  expect(button().textContent).toContain("Thanh toán");
});

test("đơn 0 ₫ không hiện ô nhập thẻ, nút là Đặt hàng", async () => {
  await show(quoteOf(0, 59000));
  expect(host.querySelector("#card-form")).toBeNull();
  expect(button().textContent).toBe("Đặt hàng");
});

test("đặt đơn 0 ₫ thì tới trang cảm ơn mà không gọi Stripe", async () => {
  mocks.placeOrder.mockResolvedValue({
    data: { success: { orderId: 7, clientSecret: null, amount: 0 } },
  });
  await show(quoteOf(0, 59000));
  await act(async () => button().click());
  expect(mocks.placeOrder).toHaveBeenCalledWith(
    expect.objectContaining({ couponCode: "FREE", expectedTotal: 0 })
  );
  expect(mocks.remember).toHaveBeenCalledWith(7);
  expect(mocks.push).toHaveBeenCalledWith("/checkout/complete?order=7");
  expect(mocks.update).not.toHaveBeenCalled();
  expect(mocks.confirmPayment).not.toHaveBeenCalled();
});
