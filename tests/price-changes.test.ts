import { describe, expect, test } from "vitest";
import { diffPrices, mergeChanges } from "@/lib/price-changes";
import { computeQuote, type QuoteVariant } from "@/lib/pricing/quote";
import { useCartStore } from "@/lib/client-store";

const variant = (id: number, price: number): QuoteVariant => ({
  variantId: id,
  productId: id * 10,
  title: `Món ${id}`,
  variantName: "Xanh",
  image: null,
  color: "#000000",
  price,
  stock: null,
  hidden: false,
});
const quote = (...items: [number, number][]) =>
  computeQuote({
    lines: items.map(([id]) => ({ variantId: id, quantity: 1 })),
    variants: items.map(([id, price]) => variant(id, price)),
    coupon: null,
  });

describe("diffPrices", () => {
  test("nêu món đổi giá, bỏ qua món mới thêm", () => {
    const prev = quote([1, 12000], [2, 8000]);
    const next = quote([1, 16000], [2, 8000], [3, 5000]);
    expect(diffPrices(prev, next)).toEqual([
      { variantId: 1, title: "Món 1", from: 12000, to: 16000 },
    ]);
  });

  test("lần tải đầu không có gì để so", () => {
    expect(diffPrices(null, quote([1, 12000]))).toEqual([]);
  });

  test("món không còn bán không có giá", () => {
    const next = computeQuote({
      lines: [{ variantId: 1, quantity: 1 }],
      variants: [],
      coupon: null,
    });
    expect(diffPrices(quote([1, 12000]), next)).toEqual([]);
  });
});

describe("mergeChanges", () => {
  const change = (from: number, to: number) => ({
    variantId: 1,
    title: "Món 1",
    from,
    to,
  });

  test("giữ giá đầu tiên khách chưa thấy", () => {
    expect(mergeChanges([change(10, 12)], [change(12, 15)])).toEqual([
      change(10, 15),
    ]);
  });

  test("giá quay về như cũ thì không còn thông báo", () => {
    expect(mergeChanges([change(10, 12)], [change(12, 10)])).toEqual([]);
  });
});

describe("cart store", () => {
  const cache = (q: ReturnType<typeof quote>, key = "k") => ({
    key,
    quote: q,
    fetchedAt: 0,
  });

  test("báo giá mới ghi lại món đổi giá; sửa giỏ hoặc 'Đã hiểu' thì xóa", () => {
    const store = useCartStore.getState();
    store.clear();
    store.setQuoteCache(cache(quote([1, 12000], [2, 8000])));
    store.setQuoteCache(cache(quote([1, 16000], [2, 9000]), "k2"));
    expect(useCartStore.getState().priceChanges.map((c) => c.variantId)).toEqual([
      1, 2,
    ]);

    useCartStore.getState().dismissPriceChanges(1);
    expect(useCartStore.getState().priceChanges.map((c) => c.variantId)).toEqual([
      2,
    ]);
    useCartStore.getState().remove(2);
    expect(useCartStore.getState().priceChanges).toEqual([]);
  });
});
