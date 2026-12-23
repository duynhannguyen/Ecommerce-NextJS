import sharp from "sharp";
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { categoryMetadata, productMetadata } from "@/lib/seo/metadata";
import { fetchPicture } from "@/lib/seo/picture";
import { getProductBySlug } from "@/server/catalog/queries";
import { category, Product, productVariants, variantsImages } from "@/server/schema";
import { createTestDb } from "./helpers/db";

const holder = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("@/server", () => ({
  get pageDb() {
    return holder.db;
  },
}));

let t: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  t = await createTestDb();
  holder.db = t.db;
  await t.db.insert(category).values([
    { id: 1, name: "Sách", slug: "sach", color: "butter" },
    { id: 2, name: "Trống", slug: "trong", color: "pink" },
  ]);
  const base = { description: "<p>Mô tả</p>", price: 90000, categoryId: 1 };
  await t.db.insert(Product).values([
    {
      ...base,
      id: 1,
      title: "Tuổi Trẻ Đáng Giá Bao Nhiêu",
      slug: "tuoi-tre-dang-gia-bao-nhieu",
      author: "Rosie Nguyễn",
      updated: new Date("2026-03-04T05:06:07Z"),
    },
    { ...base, id: 2, title: "Ẩn", slug: "an", hidden: true },
  ]);
  const variants = await t.db
    .insert(productVariants)
    .values([1, 2].map((productId) => ({ productId, productType: "A", color: "#000" })))
    .returning();
  await t.db.insert(variantsImages).values(
    variants.map(({ id }) => ({
      variantId: id,
      url: "https://utfs.io/f/a.webp",
      size: 1,
      name: "a",
      order: 0,
    })),
  );
});
afterAll(() => t.close());
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test("title và canonical", async () => {
  const product = (await getProductBySlug(t.db, "tuoi-tre-dang-gia-bao-nhieu"))!;
  const m = productMetadata(product);
  expect(m.title).toBe("Tuổi Trẻ Đáng Giá Bao Nhiêu, Rosie Nguyễn");
  expect(m.alternates!.canonical).toBe("/san-pham/tuoi-tre-dang-gia-bao-nhieu");
  expect(m.description).toBe("Mô tả");

  const bare = productMetadata({ ...product, descriptionText: "" });
  expect(bare.description).toContain("của Rosie Nguyễn, giá 90.000");
});

test("metadata của danh mục", () => {
  const m = categoryMetadata({ name: "Sổ tay", slug: "so-tay", description: null });
  expect(m.title).toBe("Sổ tay");
  expect(m.alternates!.canonical).toBe("/danh-muc/so-tay");
  expect(m.description).toContain("Sổ tay");
});

test("robots chặn đúng nơi", () => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://x.vn");
  vi.stubEnv("VERCEL_ENV", "production");
  expect(robots()).toEqual({
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/dashboard", "/auth", "/api/", "/thanh-toan"],
    },
    sitemap: "https://x.vn/sitemap.xml",
  });
});

test("robots chặn hết trên bản preview", () => {
  vi.stubEnv("VERCEL_ENV", "preview");
  expect(robots()).toEqual({ rules: { userAgent: "*", disallow: "/" } });
});

test("sitemap không có hàng ẩn, danh mục trống, hay link tương đối", async () => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://x.vn");
  const entries = await sitemap();
  expect(entries.map((e) => e.url)).toEqual([
    "https://x.vn/",
    "https://x.vn/danh-muc/sach",
    "https://x.vn/san-pham/tuoi-tre-dang-gia-bao-nhieu",
  ]);
  for (const entry of entries) {
    expect(entry.lastModified).toEqual(new Date("2026-03-04T05:06:07Z"));
  }
});

describe("fetchPicture", () => {
  const webp = () =>
    sharp({ create: { width: 20, height: 10, channels: 3, background: "#f00" } })
      .webp()
      .toBuffer();
  const stub = (...responses: Response[]) => {
    const fetchMock = vi.fn(async (_url: URL, _init: RequestInit) => responses.shift()!);
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  };

  test("đổi webp thành PNG", async () => {
    stub(new Response(new Uint8Array(await webp())));
    const picture = await fetchPicture("https://utfs.io/f/a.webp", 400, 500);
    expect(picture).toMatchObject({ width: 400, height: 200 });
    expect(picture!.src).toMatch(/^data:image\/png;base64,/);
  });

  test.each([
    "http://utfs.io/f/a.png",
    "https://evil.example/a.png",
    "https://utfs.io:8080/a.png",
    "https://user@utfs.io/a.png",
    "https://utfs.io.evil.example/a.png",
    "/a.png",
    "data:image/png;base64,AA==",
  ])("không tải %s", async (url) => {
    const fetchMock = stub();
    expect(await fetchPicture(url, 400, 500)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("không đi theo redirect ra host khác", async () => {
    const fetchMock = stub(
      new Response(null, { status: 302, headers: { location: "http://169.254.169.254/" } }),
    );
    expect(await fetchPicture("https://utfs.io/f/a.png", 400, 500)).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1].redirect).toBe("manual");
  });

  test("đi theo redirect trong danh sách host", async () => {
    stub(
      new Response(null, {
        status: 302,
        headers: { location: "https://res.cloudinary.com/a.webp" },
      }),
      new Response(new Uint8Array(await webp())),
    );
    expect(await fetchPicture("https://utfs.io/f/a.webp", 400, 500)).not.toBeNull();
  });

  test.each([
    ["quá lớn", () => new Response(new Uint8Array(9 * 1024 * 1024))],
    ["không phải ảnh", () => new Response("nope")],
    ["lỗi 500", () => new Response("", { status: 500 })],
  ])("ảnh %s thì bỏ qua", async (_name, response) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    stub(response());
    expect(await fetchPicture("https://utfs.io/f/a.png", 400, 500)).toBeNull();
    vi.restoreAllMocks();
  });
});
