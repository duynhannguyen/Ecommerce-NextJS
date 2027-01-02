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
    {
      ...base,
      id: 3,
      title: "Mới Hơn",
      slug: "moi-hon",
      updated: new Date("2026-05-06T07:08:09Z"),
    },
  ]);
  const variants = await t.db
    .insert(productVariants)
    .values([1, 2, 3].map((productId) => ({ productId, productType: "A", color: "#000" })))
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
  expect(m.alternates!.canonical).toBe("/product/tuoi-tre-dang-gia-bao-nhieu");
  expect(m.description).toBe("Mô tả");

  const bare = productMetadata({ ...product, descriptionText: "" });
  expect(bare.description).toContain("của Rosie Nguyễn, giá 90.000");
});

test("metadata của danh mục", () => {
  const m = categoryMetadata({ name: "Sổ tay", slug: "so-tay", description: null });
  expect(m.title).toBe("Sổ tay");
  expect(m.alternates!.canonical).toBe("/categories/so-tay");
  expect(m.description).toContain("Sổ tay");
});

test("robots chặn đúng nơi", () => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://x.vn");
  vi.stubEnv("VERCEL_ENV", "production");
  expect(robots()).toEqual({
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/dashboard", "/auth", "/api/", "/checkout"],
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
  const older = new Date("2026-03-04T05:06:07Z");
  const newer = new Date("2026-05-06T07:08:09Z");
  // The home page and the category take the newest date of their products.
  expect(entries).toEqual([
    { url: "https://x.vn/", lastModified: newer },
    { url: "https://x.vn/flash-sale" },
    { url: "https://x.vn/town", lastModified: newer },
    { url: "https://x.vn/categories/sach", lastModified: newer },
    { url: "https://x.vn/product/moi-hon", lastModified: newer },
    {
      url: "https://x.vn/product/tuoi-tre-dang-gia-bao-nhieu",
      lastModified: older,
    },
  ]);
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

  // A real picture: without the checks, sharp would accept each of these.
  const picture = (side: number, compressionLevel: number) =>
    sharp({
      create: { width: side, height: side, channels: 3, background: "#00f" },
    })
      .png({ compressionLevel })
      .toBuffer();

  test("ảnh đúng nhưng status lỗi thì bỏ qua", async () => {
    stub(new Response(new Uint8Array(await picture(20, 6)), { status: 500 }));
    expect(await fetchPicture("https://utfs.io/f/a.png", 400, 500)).toBeNull();
  });

  test("ảnh đúng nhưng quá lớn thì bỏ qua và hủy stream", async () => {
    // Not compressed: 1700 x 1700 x 3 bytes, more than 8 MB.
    const bytes = new Uint8Array(await picture(1700, 0));
    expect(bytes.length).toBeGreaterThan(8 * 1024 * 1024);
    const cancel = vi.fn();
    let offset = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (offset >= bytes.length) return controller.close();
        controller.enqueue(bytes.slice(offset, (offset += 64 * 1024)));
      },
      cancel,
    });
    stub(new Response(body));
    expect(await fetchPicture("https://utfs.io/f/a.png", 400, 500)).toBeNull();
    expect(cancel).toHaveBeenCalled();
    expect(offset).toBeLessThan(bytes.length);
  });

  test("không phải ảnh thì bỏ qua", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    stub(new Response("nope"));
    expect(await fetchPicture("https://utfs.io/f/a.png", 400, 500)).toBeNull();
    vi.restoreAllMocks();
  });
});
