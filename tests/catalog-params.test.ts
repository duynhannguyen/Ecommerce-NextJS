import { describe, expect, test } from "vitest";
import {
  applyFilter,
  findTag,
  countFilters,
  parseCatalogParams,
  parsePriceInput,
  toCatalogQuery,
  uniqueTags,
} from "@/lib/catalog-params";

describe("parseCatalogParams", () => {
  test("bỏ giá trị lạ", () => {
    expect(parseCatalogParams({ min: "abc", sort: "x" })).toEqual({});
    expect(
      parseCatalogParams({
        tag: "  ",
        "in-stock": "0",
        min: "-1",
        max: "1.5",
      }),
    ).toEqual({});
    expect(parseCatalogParams({ min: "1e3", max: "9".repeat(30) })).toEqual({});
  });

  test("đọc đủ năm tham số, lấy giá trị đầu khi lặp", () => {
    expect(
      parseCatalogParams({
        tag: ["kẻ ngang", "B5"],
        "in-stock": "1",
        min: "0",
        max: "50000",
        sort: "price-asc",
      }),
    ).toEqual({
      tag: "kẻ ngang",
      inStock: true,
      min: 0,
      max: 50000,
      sort: "price-asc",
    });
  });

  test("min lớn hơn max thì đổi chỗ", () => {
    expect(parseCatalogParams({ min: "9000", max: "1000" })).toEqual({
      min: 1000,
      max: 9000,
    });
  });

  test.each([
    {},
    { tag: "sổ & bút = 1", inStock: true, min: 1, max: 2 },
    { sort: "newest" as const },
    { max: 0, sort: "price-desc" as const },
  ])("đi và về %j", (filter) => {
    const query = new URLSearchParams(toCatalogQuery(filter));
    expect(parseCatalogParams(Object.fromEntries(query))).toEqual(filter);
  });
});

describe("applyFilter", () => {
  const item = (
    id: number,
    price: number,
    stocks: (number | null)[],
    tags: string[] = [],
    slug = "so",
  ) => ({
    id,
    price,
    tags,
    category: { slug },
    variants: stocks.map((stock) => ({ stock })),
  });
  // Newest first. Product 1 is newer than product 7, at the same price.
  const products = [
    item(3, 90000, [1], [], "sach"),
    item(2, 8500, [0, 0], ["mực"], "but"),
    item(1, 26000, [0, null], ["Kẻ ngang", "B5"]),
    item(7, 26000, [5], ["Đo"]),
  ];
  const ids = (filter: Parameters<typeof applyFilter>[1]) =>
    applyFilter(products, filter).map(({ id }) => id);

  test("không lọc thì giữ thứ tự, và không đổi mảng gốc", () => {
    expect(ids({})).toEqual([3, 2, 1, 7]);
    ids({ sort: "price-asc" });
    expect(products.map(({ id }) => id)).toEqual([3, 2, 1, 7]);
  });

  test("inStock giữ tồn chưa theo dõi, bỏ món hết mọi phân loại", () => {
    expect(ids({ inStock: true })).toEqual([3, 1, 7]);
  });

  test("sắp theo giá, bằng giá thì id lớn trước", () => {
    expect(ids({ sort: "price-asc" })).toEqual([2, 7, 1, 3]);
    expect(ids({ sort: "price-desc" })).toEqual([3, 7, 1, 2]);
  });

  test("lọc theo danh mục, tag và khoảng giá", () => {
    expect(ids({ categorySlug: "so" })).toEqual([1, 7]);
    expect(ids({ categorySlug: "khac" })).toEqual([]);
    expect(ids({ tag: " KẺ NGANG " })).toEqual([1]);
    expect(ids({ tag: "ke ngang" })).toEqual([]);
    expect(ids({ tag: "Đo".normalize("NFD") })).toEqual([7]);
    expect(ids({ min: 8500, max: 26000 })).toEqual([2, 1, 7]);
  });

  test("bỏ qua giá không hữu hạn", () => {
    expect(ids({ max: NaN })).toEqual([3, 2, 1, 7]);
    expect(ids({ min: NaN, max: Infinity })).toEqual([3, 2, 1, 7]);
    expect(ids({ min: Infinity })).toEqual([3, 2, 1, 7]);
  });
});

test("uniqueTags: khác hoa thường là một, khác dấu là hai", () => {
  expect(uniqueTags(["sổ", " Sổ ", "so", ""])).toEqual(["so", "sổ"]);
});

describe("parsePriceInput: ô giá người mua gõ", () => {
  test.each([
    ["26000", 26000],
    ["26.000", 26000],
    ["26,000", 26000],
    ["26.000 ₫", 26000],
    ["26.000\u00a0₫", 26000],
    [" 1.000.000₫ ", 1000000],
    ["0", 0],
  ])("%j → %j", (text, price) => expect(parsePriceInput(text)).toBe(price));

  test.each(["", "  "])("ô trống %j → không lọc", (text) =>
    expect(parsePriceInput(text)).toBeUndefined(),
  );

  test.each(["abc", "26k", "-1", "1e3", "₫", ".", "9".repeat(30)])(
    "%j không phải số → null",
    (text) => expect(parsePriceInput(text)).toBeNull(),
  );

  test("URL thì vẫn chặt", () => {
    expect(parseCatalogParams({ min: "26.000" })).toEqual({});
  });
});

test("findTag: cùng cách so với bộ lọc", () => {
  expect(findTag(["B5", "Kẻ ngang"], " b5 ")).toBe("B5");
  expect(findTag(["B5"], "a4")).toBeUndefined();
  expect(findTag(["B5"], undefined)).toBeUndefined();
});

test.each([
  [{}, 0],
  [{ sort: "price-asc" as const }, 0],
  [{ tag: "a" }, 1],
  [{ inStock: true, min: 1000 }, 2],
  [{ tag: "a", inStock: true, min: 0, max: 5 }, 3],
])("số bộ lọc đang bật của %j là %i", (filter, count) => {
  expect(countFilters(filter)).toBe(count);
});
