import { describe, expect, test } from "vitest";
import {
  breadcrumbJsonLd,
  productJsonLd,
  serializeJsonLd,
  siteJsonLd,
} from "@/lib/seo/json-ld";
import type { ProductDetail, VariantView } from "@/server/catalog/types";

const SITE_URL = "https://x.vn";

const variant = (
  id: number,
  label: string,
  stock: number | null = 10,
): VariantView => ({
  id,
  label,
  color: "#000000",
  stock,
  images: [{ url: `https://utfs.io/f/${id}.webp`, alt: label }],
});

const product = (values: Partial<ProductDetail> = {}): ProductDetail => ({
  id: 34,
  slug: "tuoi-tre-dang-gia-bao-nhieu",
  title: "Tuổi Trẻ Đáng Giá Bao Nhiêu",
  price: 90000,
  category: { id: 1, name: "Sách", slug: "sach", color: "butter" },
  variants: [variant(74, "Tái bản 2021")],
  tags: [],
  createdAt: "2026-01-01T00:00:00.000Z",
  descriptionHtml: "<p>Một cuốn sách.</p>",
  descriptionText: "Một cuốn sách.",
  author: null,
  publisher: null,
  brand: null,
  gtin: null,
  reviews: [],
  rating: null,
  coupons: [],
  updatedAt: "2026-02-01T00:00:00.000Z",
  ...values,
});

const chicKit = product({
  id: 30,
  slug: "so-lo-xo-chic-kit-b5",
  title: "Sổ Lò Xo Chic Kit B5",
  price: 26000,
  brand: "Foldermate",
  gtin: "8936000000000",
  variants: [
    variant(59, "Màu Hồng"),
    variant(58, "Màu Trắng"),
    variant(60, "Màu Xanh", 0),
    variant(61, "Màu Xanh Lá", null),
  ],
});

// The checks below read a plain object.
const jsonLd = (p: ProductDetail): any =>
  JSON.parse(JSON.stringify(productJsonLd(p, SITE_URL)));

/** What Google needs for product snippets and merchant listings. */
function expectMerchantFields(node: any) {
  expect(node.name).toBeTruthy();
  expect([node.image].flat()[0]).toMatch(/^https:\/\//);
  expect(Number.isInteger(node.offers.price)).toBe(true);
  expect(node.offers.priceCurrency).toBe("VND");
  expect(node.offers.availability).toMatch(/^https:\/\/schema\.org\//);
}

describe("productJsonLd", () => {
  test("nhiều phân loại thành ProductGroup", () => {
    const j = jsonLd(chicKit);
    expect(j["@context"]).toBe("https://schema.org");
    expect(j["@type"]).toBe("ProductGroup");
    expect(j.productGroupID).toBe("30");
    expect(j.url).toBe("https://x.vn/product/so-lo-xo-chic-kit-b5");
    expect(j.hasVariant).toHaveLength(4);
    expect(j.hasVariant[0]).toMatchObject({
      "@type": "Product",
      name: "Sổ Lò Xo Chic Kit B5, Màu Hồng",
      sku: "GT-59",
      offers: {
        "@type": "Offer",
        price: 26000,
        priceCurrency: "VND",
        availability: "https://schema.org/InStock",
        url: "https://x.vn/product/so-lo-xo-chic-kit-b5?variant=59",
        itemCondition: "https://schema.org/NewCondition",
        seller: { "@type": "Organization", name: "Tiệm Sách Gấp Trang" },
      },
    });
    j.hasVariant.forEach(expectMerchantFields);
    expect(j.brand).toEqual({ "@type": "Brand", name: "Foldermate" });
  });

  test("variesBy chỉ có khi mọi phân loại là màu hoặc mực", () => {
    const j = jsonLd(chicKit);
    expect(j.variesBy).toBe("https://schema.org/color");
    expect(j.hasVariant[0].color).toBe("Hồng");

    const mixed = jsonLd(
      product({ variants: [variant(1, "Mẫu 1"), variant(2, "Màu Xanh")] }),
    );
    expect(mixed).not.toHaveProperty("variesBy");
    expect(mixed.hasVariant[1]).not.toHaveProperty("color");
  });

  test("GTIN chỉ có khi sản phẩm có đúng một phân loại", () => {
    expect(JSON.stringify(jsonLd(chicKit))).not.toContain("gtin");
    expect(jsonLd(product({ gtin: "8936000000000" })).gtin).toBe(
      "8936000000000",
    );
  });

  test("một phân loại thành Product, không có hasVariant", () => {
    const j = jsonLd(product());
    expect(j["@type"]).toBe("Product");
    expect(j).not.toHaveProperty("hasVariant");
    expect(j).not.toHaveProperty("productGroupID");
    expect(j.sku).toBe("GT-74");
    expect(j.offers.url).toBe(
      "https://x.vn/product/tuoi-tre-dang-gia-bao-nhieu",
    );
    expect(j.offers).not.toHaveProperty("priceValidUntil");
    expect(j.description).toBe("Một cuốn sách.");
    expectMerchantFields(j);
  });

  test("sách có author và thêm loại Book", () => {
    const j = jsonLd(product({ author: "Rosie Nguyễn", publisher: "Hội Nhà Văn" }));
    expect(j["@type"]).toEqual(["Product", "Book"]);
    expect(j.author).toEqual({ "@type": "Person", name: "Rosie Nguyễn" });
    expect(j.publisher).toEqual({ "@type": "Organization", name: "Hội Nhà Văn" });
  });

  test("tồn 0 thành OutOfStock; tồn null thành InStock", () => {
    const j = jsonLd(chicKit);
    expect(j.hasVariant[2].offers.availability).toBe(
      "https://schema.org/OutOfStock",
    );
    expect(j.hasVariant[3].offers.availability).toBe(
      "https://schema.org/InStock",
    );
  });

  test("không có đánh giá thì không có aggregateRating; thiếu thì không có khóa", () => {
    const j = jsonLd(product({ descriptionText: "" }));
    for (const key of [
      "aggregateRating",
      "brand",
      "gtin",
      "author",
      "publisher",
      "description",
    ]) {
      expect(j).not.toHaveProperty(key);
    }
  });

  test("điểm đánh giá giống trên trang", () => {
    const j = jsonLd(product({ rating: { average: 4.5, count: 2 } }));
    expect(j.aggregateRating).toEqual({
      "@type": "AggregateRating",
      ratingValue: 4.5,
      reviewCount: 2,
    });
  });
});

test("breadcrumb có vị trí và link tuyệt đối", () => {
  const j: any = breadcrumbJsonLd(
    [
      { name: "Trang chủ", path: "/" },
      { name: "Sách", path: "/categories/sach" },
    ],
    SITE_URL,
  );
  expect(j.itemListElement).toEqual([
    { "@type": "ListItem", position: 1, name: "Trang chủ", item: "https://x.vn/" },
    {
      "@type": "ListItem",
      position: 2,
      name: "Sách",
      item: "https://x.vn/categories/sach",
    },
  ]);
});

test("trang chủ có OnlineStore và WebSite có SearchAction", () => {
  const [store, website]: any[] = siteJsonLd(SITE_URL);
  expect(store["@type"]).toBe("OnlineStore");
  expect(website.potentialAction["@type"]).toBe("SearchAction");
  expect(website.potentialAction.target.urlTemplate).toBe(
    "https://x.vn/search?q={search_term_string}",
  );
});

test("chặn thoát thẻ script", () => {
  const value = "</script><b>&\u2028\u2029";
  const text = serializeJsonLd({ a: value });
  expect(text).not.toMatch(/[<>&\u2028\u2029]/);
  expect(JSON.parse(text)).toEqual({ a: value });
});

describe("flash sale", () => {
  const offer = {
    itemId: 1,
    saleId: 1,
    salePrice: 149000,
    slots: 20,
    remaining: 6,
    startsAt: "2026-12-24T10:00:00.000Z",
    endsAt: "2026-12-24T13:00:00.000Z",
  };
  const book = product({ price: 190000, offers: [offer] });
  const read = (now: string) =>
    JSON.parse(JSON.stringify(productJsonLd(book, SITE_URL, new Date(now))));

  test("đợt đang chạy: giá sale, hạn giá và giá gạch ngang", () => {
    const { offers } = read("2026-12-24T11:00:00Z");
    expect(offers).toMatchObject({
      price: 149000,
      priceValidUntil: "2026-12-24T13:00:00.000Z",
      priceSpecification: {
        priceType: "https://schema.org/StrikethroughPrice",
        price: 190000,
      },
    });
  });

  test("đợt chưa chạy hoặc đã hết: giá gốc, không có hạn giá", () => {
    for (const now of ["2026-12-24T09:00:00Z", "2026-12-24T13:00:00Z"]) {
      const { offers } = read(now);
      expect(offers.price).toBe(190000);
      expect(offers).not.toHaveProperty("priceValidUntil");
      expect(offers).not.toHaveProperty("priceSpecification");
    }
  });

  test("hết suất thì giá gốc", () => {
    const empty = product({
      price: 190000,
      offers: [{ ...offer, remaining: 0 }],
    });
    const { offers } = JSON.parse(
      JSON.stringify(productJsonLd(empty, SITE_URL, new Date("2026-12-24T11:00:00Z"))),
    );
    expect(offers.price).toBe(190000);
  });
});
