// @vitest-environment jsdom
import { createElement } from "react";
import { act } from "react-dom/test-utils";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useCartStore } from "@/lib/client-store";
import type { Quote } from "@/lib/pricing/quote";
import {
  QUOTE_CACHE_TTL_MS,
  QUOTE_DEBOUNCE_MS,
  useCartQuote,
  type UseCartQuoteOptions,
} from "@/lib/use-cart-quote";
import { getCartQuote } from "@/server/actions/get-cart-quote";

vi.mock("@/server/actions/get-cart-quote", () => ({
  getCartQuote: vi.fn(),
}));

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const mockGetCartQuote = vi.mocked(getCartQuote);

function makeQuote(total: number): Quote {
  return {
    lines: [],
    subtotal: total,
    discount: 0,
    total,
    coupon: null,
    couponError: null,
    canCheckout: true,
    blockReason: null,
  };
}

let root: Root;
let host: HTMLElement;
let latest: ReturnType<typeof useCartQuote>;

function Probe({
  couponCode,
  options,
}: {
  couponCode?: string;
  options?: UseCartQuoteOptions;
}) {
  latest = useCartQuote(couponCode, options);
  return null;
}

const mount = (couponCode?: string, options?: UseCartQuoteOptions) =>
  act(async () => {
    root.render(createElement(Probe, { couponCode, options }));
  });

const unmount = () =>
  act(async () => {
    root.unmount();
    root = createRoot(host);
  });

const flush = () =>
  act(async () => {
    await Promise.resolve();
  });

beforeEach(() => {
  vi.useFakeTimers();
  mockGetCartQuote.mockReset();
  useCartStore.setState({ lines: [], quoteCache: null, paying: false });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.useRealTimers();
});

test("giỏ rỗng không gọi server", async () => {
  await mount();
  expect(latest.quote).toBeNull();
  expect(latest.loading).toBe(false);
  expect(latest.failed).toBe(false);
  expect(mockGetCartQuote).not.toHaveBeenCalled();
});

test("mở giỏ lần đầu gọi ngay và mở lại trong TTL thì dùng cache", async () => {
  const quote = makeQuote(50_000);
  mockGetCartQuote.mockResolvedValue({ data: { success: quote } } as any);
  useCartStore.getState().add(1, 2);

  await mount();
  expect(mockGetCartQuote).toHaveBeenCalledTimes(1);
  expect(latest.quote).toEqual(quote);
  expect(latest.loading).toBe(false);

  // Đóng rồi mở lại sau 10 giây (còn trong TTL).
  await unmount();
  vi.advanceTimersByTime(10_000);
  await mount();
  expect(mockGetCartQuote).toHaveBeenCalledTimes(1);
  expect(latest.quote).toEqual(quote);
  expect(latest.loading).toBe(false);
  expect(latest.failed).toBe(false);
});

test("quá TTL thì vẫn hiện cache cũ rồi fetch mới ở nền", async () => {
  const oldQuote = makeQuote(50_000);
  const newQuote = makeQuote(60_000);
  let resolveNext!: (value: any) => void;
  mockGetCartQuote
    .mockResolvedValueOnce({ data: { success: oldQuote } } as any)
    .mockImplementationOnce(
      () => new Promise((resolve) => (resolveNext = resolve)),
    );
  useCartStore.getState().add(1, 2);

  await mount();
  expect(latest.quote).toEqual(oldQuote);

  await unmount();
  vi.advanceTimersByTime(QUOTE_CACHE_TTL_MS + 1);
  await mount();

  // Hiện ngay dữ liệu cũ trong khi đang fetch mới.
  expect(latest.quote).toEqual(oldQuote);
  expect(latest.loading).toBe(true);
  expect(mockGetCartQuote).toHaveBeenCalledTimes(2);

  await act(async () => {
    resolveNext({ data: { success: newQuote } });
  });
  expect(latest.quote).toEqual(newQuote);
  expect(latest.loading).toBe(false);
});

test("checkout (fresh: true) luôn bỏ qua TTL nhưng vẫn giữ cache tạm khi tải", async () => {
  const cachedQuote = makeQuote(50_000);
  const freshQuote = makeQuote(55_000);
  let resolveFresh!: (value: any) => void;
  mockGetCartQuote
    .mockResolvedValueOnce({ data: { success: cachedQuote } } as any)
    .mockImplementationOnce(
      () => new Promise((resolve) => (resolveFresh = resolve)),
    );
  useCartStore.getState().add(1, 2);

  await mount();
  await unmount();

  // Vào checkout ngay sau đó (chưa hết TTL).
  await mount(undefined, { fresh: true });
  expect(mockGetCartQuote).toHaveBeenCalledTimes(2);
  expect(latest.quote).toEqual(cachedQuote);
  expect(latest.loading).toBe(true);

  await act(async () => {
    resolveFresh({ data: { success: freshQuote } });
  });
  expect(latest.quote).toEqual(freshQuote);
  expect(latest.loading).toBe(false);
});

test("đổi số lượng khi đang mở được debounce và giữ quote cũ", async () => {
  const first = makeQuote(25_000);
  const second = makeQuote(50_000);
  mockGetCartQuote
    .mockResolvedValueOnce({ data: { success: first } } as any)
    .mockResolvedValueOnce({ data: { success: second } } as any);
  useCartStore.getState().add(1, 1);

  await mount();
  expect(mockGetCartQuote).toHaveBeenCalledTimes(1);

  await act(async () => {
    useCartStore.getState().setQuantity(1, 2);
  });
  expect(latest.loading).toBe(true);
  expect(latest.quote).toEqual(first);
  expect(mockGetCartQuote).toHaveBeenCalledTimes(1);

  await act(async () => {
    vi.advanceTimersByTime(QUOTE_DEBOUNCE_MS);
  });
  await flush();
  expect(mockGetCartQuote).toHaveBeenCalledTimes(2);
  expect(latest.quote).toEqual(second);
  expect(latest.loading).toBe(false);
});

test("retry bỏ qua cache còn hạn và gọi lại ngay", async () => {
  const first = makeQuote(50_000);
  const refreshed = makeQuote(65_000);
  mockGetCartQuote
    .mockResolvedValueOnce({ data: { success: first } } as any)
    .mockResolvedValueOnce({ data: { success: refreshed } } as any);
  useCartStore.getState().add(1, 2);

  await mount();
  expect(latest.quote).toEqual(first);

  await act(async () => {
    latest.retry();
  });
  await flush();
  expect(mockGetCartQuote).toHaveBeenCalledTimes(2);
  expect(latest.quote).toEqual(refreshed);
  expect(latest.loading).toBe(false);
});
