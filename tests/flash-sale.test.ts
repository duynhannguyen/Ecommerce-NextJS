import { describe, expect, test } from "vitest";
import {
  FlashSaleSchema,
  activeOffer,
  percentOff,
  saleStatus,
  type SaleOffer,
} from "@/lib/flash-sale";

const at = (iso: string) => new Date(iso);
const sale = {
  active: true,
  startsAt: at("2026-12-24T10:00:00Z"),
  endsAt: at("2026-12-24T13:00:00Z"),
};

describe("saleStatus", () => {
  test("biên giờ", () => {
    expect(saleStatus(sale, at("2026-12-24T09:59:59.999Z"))).toBe("upcoming");
    expect(saleStatus(sale, sale.startsAt)).toBe("running");
    expect(saleStatus(sale, at("2026-12-24T12:59:59.999Z"))).toBe("running");
    expect(saleStatus(sale, sale.endsAt)).toBe("ended");
    expect(saleStatus({ ...sale, active: false }, sale.startsAt)).toBe("off");
  });
});

describe("activeOffer", () => {
  const offer = (extra: Partial<SaleOffer> = {}): SaleOffer => ({
    itemId: 1,
    saleId: 1,
    salePrice: 149000,
    slots: 20,
    remaining: 6,
    startsAt: sale.startsAt.toISOString(),
    endsAt: sale.endsAt.toISOString(),
    ...extra,
  });
  const now = at("2026-12-24T11:00:00Z");

  test("đang chạy và còn suất thì nhận", () => {
    expect(activeOffer([offer()], 190000, now)?.salePrice).toBe(149000);
    expect(activeOffer([offer({ remaining: null })], 190000, now)).not.toBeNull();
  });

  test("hết suất hoặc giá gốc đã thấp hơn giá sale thì là null", () => {
    expect(activeOffer([offer({ remaining: 0 })], 190000, now)).toBeNull();
    expect(activeOffer([offer()], 149000, now)).toBeNull();
    expect(activeOffer([offer()], 120000, now)).toBeNull();
  });

  test("chưa bắt đầu hoặc đã kết thúc thì là null", () => {
    expect(activeOffer([offer()], 190000, at("2026-12-24T09:00:00Z"))).toBeNull();
    expect(activeOffer([offer()], 190000, sale.endsAt)).toBeNull();
  });

  test("nhiều đợt thì lấy giá thấp nhất", () => {
    const best = activeOffer(
      [offer({ itemId: 1 }), offer({ itemId: 2, salePrice: 100000 })],
      190000,
      now
    );
    expect(best?.itemId).toBe(2);
  });
});

test("percentOff làm tròn xuống", () => {
  expect(percentOff(190000, 149000)).toBe(21);
  expect(percentOff(100, 100)).toBe(0);
  expect(percentOff(100, 120)).toBe(0);
  expect(percentOff(0, 0)).toBe(0);
});

describe("FlashSaleSchema", () => {
  const valid = {
    name: "  Giáng sinh ",
    startsAt: "2026-12-24T20:00",
    endsAt: "2026-12-25T20:00",
    items: [{ productId: 1, salePrice: 12000, slots: 5 }],
  };

  test("đổi giờ Việt Nam sang Date và cắt tên", () => {
    const parsed = FlashSaleSchema.parse(valid);
    expect(parsed.name).toBe("Giáng sinh");
    expect(parsed.startsAt.toISOString()).toBe("2026-12-24T13:00:00.000Z");
  });

  test("từ chối giờ kết thúc không sau giờ bắt đầu", () => {
    const result = FlashSaleSchema.safeParse({ ...valid, endsAt: valid.startsAt });
    expect(result.success).toBe(false);
  });

  test("từ chối sản phẩm trùng, giá 0, danh sách rỗng", () => {
    const dup = { productId: 1, salePrice: 1000, slots: null };
    expect(
      FlashSaleSchema.safeParse({ ...valid, items: [dup, dup] }).success
    ).toBe(false);
    expect(
      FlashSaleSchema.safeParse({ ...valid, items: [{ ...dup, salePrice: 0 }] })
        .success
    ).toBe(false);
    expect(FlashSaleSchema.safeParse({ ...valid, items: [] }).success).toBe(false);
  });
});
