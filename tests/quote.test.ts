import { describe, expect, test } from "vitest";
import type { SaleOffer } from "@/lib/flash-sale";
import {
  MAX_QUANTITY,
  MIN_ORDER,
  computeQuote,
  type QuoteCoupon,
  type QuoteVariant,
} from "@/lib/pricing/quote";

const variant = (
  variantId: number,
  price: number,
  extra: Partial<QuoteVariant> = {}
): QuoteVariant => ({
  variantId,
  productId: variantId * 10,
  title: `Món ${variantId}`,
  variantName: "Xanh",
  image: null,
  color: "#000000",
  price,
  stock: null,
  hidden: false,
  ...extra,
});

const so = variant(1, 26000);
const but = variant(2, 8500);

const q = (
  items: [QuoteVariant, number][],
  coupon: QuoteCoupon | null = null
) =>
  computeQuote({
    lines: items.map(([v, quantity]) => ({
      variantId: v.variantId,
      quantity,
    })),
    variants: items.map(([v]) => v),
    coupon,
  });

const code = (
  type: QuoteCoupon["type"],
  amount: number,
  productIds: number[] | null = null
): QuoteCoupon => ({
  id: "c1",
  code: "MA",
  type,
  amount,
  allProducts: productIds === null,
  productIds: productIds ?? [],
});

test("tổng thường", () => {
  const quote = q([
    [so, 2],
    [but, 1],
  ]);
  expect(quote).toMatchObject({
    subtotal: 60500,
    discount: 0,
    total: 60500,
    coupon: null,
    couponError: null,
    canCheckout: true,
    blockReason: null,
  });
  expect(quote.lines[0]).toEqual({
    variantId: 1,
    productId: 10,
    title: "Món 1",
    variantName: "Xanh",
    image: null,
    color: "#000000",
    quantity: 2,
    unitPrice: 26000,
    listPrice: 26000,
    maxQuantity: 99,
    lineTotal: 52000,
    discount: 0,
    error: null,
    sale: null,
  });
});

test("giảm 10% mọi sản phẩm", () => {
  const quote = q(
    [
      [so, 2],
      [but, 1],
    ],
    code("Percented", 10)
  );
  expect(quote.discount).toBe(6050);
  expect(quote.total).toBe(54450);
  expect(quote.lines.map((l) => l.discount)).toEqual([5200, 850]);
  expect(quote.coupon).toEqual({ id: "c1", code: "MA" });
});

test("giảm % cho sản phẩm chọn riêng chỉ giảm dòng đó", () => {
  const quote = q(
    [
      [so, 2],
      [but, 1],
    ],
    code("Percented", 10, [so.productId])
  );
  expect(quote.lines.map((l) => l.discount)).toEqual([5200, 0]);
  expect(quote.total).toBe(55300);
});

test("phần lẻ của tiền giảm bị bỏ", () => {
  expect(q([[variant(3, 8505), 1]], code("Percented", 10)).discount).toBe(850);
});

test("giảm cố định 20000 mọi sản phẩm chỉ trừ một lần", () => {
  const quote = q(
    [
      [so, 2],
      [but, 1],
    ],
    code("Fixed", 20000)
  );
  expect(quote.total).toBe(40500);
  expect(quote.discount).toBe(20000);
  expect(quote.lines.map((l) => l.discount)).toEqual([0, 0]);
});

test("giảm cố định mọi sản phẩm không làm tổng âm", () => {
  const quote = q([[but, 1]], code("Fixed", 20000));
  expect(quote.discount).toBe(8500);
  expect(quote.total).toBe(0);
  expect(quote.canCheckout).toBe(true);
});

test("giảm cố định cho sản phẩm chọn riêng trừ một lần mỗi dòng, không âm", () => {
  const quote = q(
    [
      [so, 2],
      [but, 1],
    ],
    code("Fixed", 10000, [so.productId, but.productId])
  );
  expect(quote.lines.map((l) => l.discount)).toEqual([10000, 8500]);
  expect(quote.total).toBe(42000);
});

test("coupon không áp cho món nào thì coupon null và có couponError", () => {
  const quote = q([[so, 1]], code("Fixed", 10000, [999]));
  expect(quote.coupon).toBeNull();
  expect(quote.couponError).toBe("Mã này không áp dụng cho món nào trong giỏ");
  expect(quote.discount).toBe(0);
  expect(quote.total).toBe(26000);
  expect(quote.canCheckout).toBe(true);
});

test("couponError từ server được giữ nguyên", () => {
  const quote = computeQuote({
    lines: [{ variantId: 1, quantity: 1 }],
    variants: [so],
    coupon: null,
    couponError: "Mã đã hết hạn",
  });
  expect(quote.couponError).toBe("Mã đã hết hạn");
  expect(quote.total).toBe(26000);
});

test("dưới 15000 thì chặn", () => {
  expect(MIN_ORDER).toBe(15000);
  const quote = q([[but, 1]]);
  expect(quote.canCheckout).toBe(false);
  expect(quote.blockReason).toBe("Đơn tối thiểu là 15.000 ₫");
  expect(q([[variant(3, 15000), 1]]).canCheckout).toBe(true);
});

test("thiếu hàng: tồn 3, mua 4", () => {
  const quote = q([[variant(3, 26000, { stock: 3 }), 4]]);
  expect(quote.lines[0].error).toBe("NOT_ENOUGH_STOCK");
  expect(quote.lines[0].maxQuantity).toBe(3);
  expect(quote.subtotal).toBe(0);
  expect(quote.canCheckout).toBe(false);
  expect(quote.blockReason).toBe(
    "Có món trong giỏ chưa mua được, bạn kiểm tra lại giỏ hàng nhé"
  );
});

test("hết hàng: tồn 0", () => {
  const quote = q([[variant(3, 26000, { stock: 0 }), 1]]);
  expect(quote.lines[0].error).toBe("OUT_OF_STOCK");
  expect(quote.lines[0].maxQuantity).toBe(0);
  expect(quote.canCheckout).toBe(false);
});

test("món ẩn hoặc không có thật: NOT_FOUND, không tính vào subtotal", () => {
  const hidden = variant(3, 90000, { hidden: true });
  const quote = computeQuote({
    lines: [
      { variantId: 1, quantity: 1 },
      { variantId: 3, quantity: 1 },
      { variantId: 404, quantity: 1 },
    ],
    variants: [so, hidden],
    coupon: code("Percented", 10),
  });
  expect(quote.lines.map((l) => l.error)).toEqual([
    null,
    "NOT_FOUND",
    "NOT_FOUND",
  ]);
  expect(quote.lines[1]).toMatchObject({
    unitPrice: 0,
    lineTotal: 0,
    discount: 0,
    maxQuantity: 0,
  });
  expect(quote.subtotal).toBe(26000);
  expect(quote.discount).toBe(2600);
  expect(quote.canCheckout).toBe(false);
});

test("cùng variantId hai dòng được gộp thành một", () => {
  const quote = q([
    [so, 1],
    [so, 2],
  ]);
  expect(quote.lines).toHaveLength(1);
  expect(quote.lines[0].quantity).toBe(3);
  expect(quote.subtotal).toBe(78000);
});

test("gộp xong mới so với tồn", () => {
  const few = variant(3, 26000, { stock: 3 });
  const quote = q([
    [few, 2],
    [few, 2],
  ]);
  expect(quote.lines[0].error).toBe("NOT_ENOUGH_STOCK");
});

test("tồn null: maxQuantity 99", () => {
  expect(MAX_QUANTITY).toBe(99);
  expect(q([[so, 1]]).lines[0].maxQuantity).toBe(99);
  expect(q([[variant(3, 1000, { stock: 500 }), 1]]).lines[0].maxQuantity).toBe(
    99
  );
  expect(q([[so, 100]]).lines[0].error).toBe("NOT_ENOUGH_STOCK");
});

test("số lượng không phải số nguyên dương bị bỏ qua", () => {
  const quote = q([
    [so, 1],
    [but, -3],
    [variant(3, 1000), 0],
    [variant(4, 1000), 1.5],
  ]);
  expect(quote.lines.map((l) => l.variantId)).toEqual([1]);
  expect(quote.total).toBe(26000);
});

test("giỏ rỗng: canCheckout false, blockReason 'Giỏ hàng đang trống'", () => {
  const quote = q([]);
  expect(quote.canCheckout).toBe(false);
  expect(quote.blockReason).toBe("Giỏ hàng đang trống");
});

test.each([
  ["mọi sản phẩm, giảm %", code("Percented", 10)],
  ["mọi sản phẩm, cố định", code("Fixed", 20000)],
  ["sản phẩm chọn riêng", code("Percented", 10, [30])],
])("mã chỉ khớp dòng thiếu hàng thì không báo sai: %s", (_, coupon) => {
  const quote = q([[variant(3, 26000, { stock: 0 }), 1]], coupon);
  expect(quote.coupon).toEqual({ id: "c1", code: "MA" });
  expect(quote.couponError).toBeNull();
  expect(quote.discount).toBe(0);
  expect(quote.canCheckout).toBe(false);
});

test("dòng NOT_FOUND không được tính là khớp mã", () => {
  const hidden = variant(3, 90000, { hidden: true });
  const quote = q(
    [
      [so, 1],
      [hidden, 1],
    ],
    code("Percented", 10, [hidden.productId])
  );
  expect(quote.coupon).toBeNull();
  expect(quote.couponError).toBe("Mã này không áp dụng cho món nào trong giỏ");
});

test("món ẩn trả về y như món không có thật", () => {
  const hidden = variant(3, 90000, { hidden: true, image: "bi-mat.jpg" });
  const quote = computeQuote({
    lines: [
      { variantId: 3, quantity: 1 },
      { variantId: 404, quantity: 1 },
    ],
    variants: [hidden],
    coupon: null,
  });
  const [unlisted, unknown] = quote.lines;
  expect(unlisted).toEqual({ ...unknown, variantId: 3 });
});

test("mã mọi sản phẩm không khớp giỏ chỉ có món ẩn", () => {
  const quote = q([[variant(3, 90000, { hidden: true }), 1]], code("Percented", 10));
  expect(quote.coupon).toBeNull();
  expect(quote.couponError).toBe("Mã này không áp dụng cho món nào trong giỏ");
});

test("đơn trên 99.999.999 ₫ thì không thanh toán được", () => {
  const limit = variant(3, 99_999_999);
  expect(q([[limit, 1]])).toMatchObject({ canCheckout: true });
  expect(q([[limit, 1], [so, 1]])).toMatchObject({
    canCheckout: false,
    blockReason: "Đơn tối đa là 99.999.999 ₫. Bạn chia thành nhiều đơn nhé.",
  });
});

describe("flash sale", () => {
  const T0 = new Date("2026-12-24T12:00:00Z");
  const offer = (extra: Partial<SaleOffer> = {}): SaleOffer => ({
    itemId: 7,
    saleId: 1,
    salePrice: 12000,
    slots: 5,
    remaining: 5,
    startsAt: "2026-12-24T10:00:00.000Z",
    endsAt: "2026-12-24T14:00:00.000Z",
    ...extra,
  });
  const onSale = (id: number, price: number, extra: Partial<SaleOffer> = {}) =>
    variant(id, price, { productId: 100, offer: offer(extra) });
  const run = (
    items: [QuoteVariant, number][],
    coupon: QuoteCoupon | null = null,
    now: Date = T0
  ) =>
    computeQuote({
      lines: items.map(([v, quantity]) => ({ variantId: v.variantId, quantity })),
      variants: items.map(([v]) => v),
      coupon,
      now,
    });

  const sale = onSale(5, 16000);

  test("dòng sale dùng giá sale và giữ giá gốc", () => {
    const { lines, total } = run([[sale, 1]]);
    expect(lines[0]).toMatchObject({
      unitPrice: 12000,
      listPrice: 16000,
      sale: { itemId: 7, endsAt: "2026-12-24T14:00:00.000Z" },
    });
    expect(total).toBe(12000);
  });

  test("coupon 10% mọi sản phẩm bỏ qua dòng sale", () => {
    const result = run([[sale, 1], [but, 2]], code("Percented", 10));
    expect(result.discount).toBe(1700);
    expect(result.total).toBe(27300);
  });

  test("coupon cố định mọi sản phẩm chỉ trừ tới tổng dòng thường", () => {
    const result = run([[sale, 1], [but, 2]], code("Fixed", 20000));
    expect(result.discount).toBe(17000);
    expect(result.total).toBe(12000);
    expect(result.canCheckout).toBe(false);
  });

  test("giỏ chỉ có dòng sale thì coupon báo lỗi riêng", () => {
    const result = run([[sale, 2]], code("Percented", 10));
    expect(result.coupon).toBeNull();
    expect(result.couponError).toContain("flash sale");
    expect(result.discount).toBe(0);
  });

  test("hai phân loại chung suất: còn 2, mua 2 và 1", () => {
    const a = onSale(5, 16000, { remaining: 2 });
    const b = onSale(6, 16000, { remaining: 2 });
    const { lines, canCheckout } = run([[a, 2], [b, 1]]);
    expect(lines[0].error).toBeNull();
    expect(lines[1]).toMatchObject({ error: "NOT_ENOUGH_SLOTS", maxQuantity: 0 });
    expect(canCheckout).toBe(false);
  });

  test("còn 2 suất, mua 3 một dòng: NOT_ENOUGH_SLOTS, maxQuantity 2", () => {
    const { lines } = run([[onSale(5, 16000, { remaining: 2 }), 3]]);
    expect(lines[0]).toMatchObject({ error: "NOT_ENOUGH_SLOTS", maxQuantity: 2 });
  });

  test("maxQuantity là số nhỏ hơn giữa tồn kho và suất", () => {
    const v = variant(5, 16000, {
      productId: 100,
      stock: 1,
      offer: offer({ remaining: 4 }),
    });
    expect(run([[v, 1]]).lines[0].maxQuantity).toBe(1);
  });

  test("hết suất thì về giá gốc, không lỗi", () => {
    const { lines } = run([[onSale(5, 16000, { remaining: 0 }), 1]]);
    expect(lines[0]).toMatchObject({ unitPrice: 16000, sale: null, error: null });
  });

  test("không giới hạn suất thì không bao giờ hết", () => {
    const { lines } = run([[onSale(5, 16000, { slots: null, remaining: null }), 50]]);
    expect(lines[0]).toMatchObject({ unitPrice: 12000, error: null });
  });

  test("sale chưa bắt đầu hoặc đã kết thúc thì giá gốc", () => {
    expect(run([[sale, 1]], null, new Date("2026-12-24T09:59:59Z")).lines[0].unitPrice).toBe(16000);
    expect(run([[sale, 1]], null, new Date("2026-12-24T14:00:00Z")).lines[0].unitPrice).toBe(16000);
  });

  test("giá gốc thấp hơn giá sale thì trả giá gốc, sale null", () => {
    const { lines } = run([[onSale(5, 11000), 1]]);
    expect(lines[0]).toMatchObject({ unitPrice: 11000, listPrice: 11000, sale: null });
  });
});
