import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import BannerSlide from "@/components/home/banner-slide";
import {
  BannerSchema,
  bannerStatus,
  isSafeHref,
  MAX_LIVE_BANNERS,
  type BannerView,
} from "@/lib/banner";
import { deleteBanner } from "@/server/actions/delete-banner";
import { reorderBanners } from "@/server/actions/reorder-banners";
import { saveBanner } from "@/server/actions/save-banner";
import { toggleBanner } from "@/server/actions/toggle-banner";
import { listLiveBanners } from "@/server/banner/queries";
import type { Db } from "@/server/db-types";
import { banner } from "@/server/schema";
import { createTestDb } from "./helpers/db";

const holder = vi.hoisted(() => ({ db: undefined as any, role: "admin" }));
const revalidatePath = vi.hoisted(() => vi.fn());
vi.mock("@/server", () => ({
  get db() {
    return holder.db;
  },
}));
vi.mock("@/server/tx", () => ({
  runTx: (fn: (tx: Db) => Promise<unknown>) => (holder.db as Db).transaction(fn),
}));
vi.mock("@/server/auth", () => ({
  auth: async () => ({ user: { id: "u", role: holder.role } }),
}));
vi.mock("next/cache", () => ({ revalidatePath }));

const PICTURE = "https://utfs.io/f/a.webp";
const input = (values: object = {}) => ({
  kind: "text" as const,
  title: "Sổ Capybara đã lên kệ",
  buttonLabel: "Chọn mẫu",
  href: "/san-pham/so",
  imageUrl: PICTURE,
  color: "blue" as const,
  ...values,
});

describe("isSafeHref", () => {
  test.each([
    "/san-pham/a",
    "/flash-sale",
    "https://a.vn/x",
    "  /tim-kiem?q=so  ",
  ])("nhận %j", (href) => expect(isSafeHref(href)).toBe(true));

  test.each([
    "javascript:alert(1)",
    "//evil.com",
    "http://a.vn",
    "/\\evil.com",
    "/..//evil.com",
    "/.//evil.com",
    " ",
    "https://",
    "https:///evil.com",
    "https:evil.com",
    "https://shop.vn@evil.com",
    "https://u:p@evil.com",
    "/\t/evil.com",
    "/a\nb",
    "https://a.vn/\u0000",
    "https://a.vn\\@evil.com",
    "data:text/html,x",
    "san-pham/a",
  ])("từ chối %j", (href) => expect(isSafeHref(href)).toBe(false));
});

describe("bannerStatus", () => {
  const startsAt = new Date("2026-12-24T13:00:00Z");
  const endsAt = new Date("2026-12-25T13:00:00Z");
  const at = (now: Date, active = true) =>
    bannerStatus({ active, startsAt, endsAt }, now);

  test("đúng giờ bắt đầu là live, đúng giờ kết thúc là ended", () => {
    expect(at(new Date(startsAt.getTime() - 1))).toBe("scheduled");
    expect(at(startsAt)).toBe("live");
    expect(at(new Date(endsAt.getTime() - 1))).toBe("live");
    expect(at(endsAt)).toBe("ended");
  });

  test("tắt thì là off, không có giờ thì luôn live", () => {
    expect(at(startsAt, false)).toBe("off");
    expect(
      bannerStatus({ active: true, startsAt: null, endsAt: null }, startsAt)
    ).toBe("live");
  });
});

describe("BannerSchema", () => {
  const parse = (values: object) => BannerSchema.safeParse(input(values));

  test.each([
    { title: "" },
    { title: "a".repeat(41) },
    { buttonLabel: " " },
    { buttonLabel: "a".repeat(21) },
    { kind: "image", alt: "" },
    { href: "//evil.com" },
    { imageUrl: "" },
    { imageUrl: "https://example.com/a.jpg" },
    { imageUrl: "http://utfs.io/f/a.jpg" },
    { kind: "image", alt: "Sách", mobileImageUrl: "https://example.com/a" },
    { color: "red" },
    { startsAt: "2026-02-31T10:00" },
    { endsAt: "abc" },
  ])("từ chối %j", (values) => expect(parse(values).success).toBe(false));

  test("kiểu chữ cần tiêu đề và nút, kiểu ảnh cần mô tả", () => {
    expect(parse({ title: "a".repeat(40) }).success).toBe(true);
    expect(parse({ kind: "image", alt: "Sách mới" }).success).toBe(true);
  });

  test("giờ kết thúc phải sau giờ bắt đầu", () => {
    const startsAt = "2026-12-24T20:00";
    expect(parse({ startsAt, endsAt: startsAt }).success).toBe(false);
    expect(parse({ startsAt, endsAt: "2026-12-24T20:01" }).success).toBe(true);
  });

  test("lỗi của mọi ô hiện cùng lúc", () => {
    const result = parse({ title: "", href: "x", imageUrl: "" });
    expect(
      !result.success && result.error.issues.map((issue) => issue.path[0])
    ).toEqual(expect.arrayContaining(["title", "href", "imageUrl"]));
  });

  test("ô không dùng thành null, link được cắt khoảng trắng, parse lại như cũ", () => {
    const text = BannerSchema.parse(
      input({ href: " /a ", mobileImageUrl: PICTURE, alt: " ", endsAt: "" })
    );
    expect(text).toMatchObject({
      href: "/a",
      mobileImageUrl: null,
      alt: null,
      startsAt: null,
      endsAt: null,
    });
    const image = BannerSchema.parse(input({ kind: "image", alt: "Sách" }));
    expect(image).toMatchObject({ title: null, buttonLabel: null });
    // The form sends what the schema gave it.
    expect(BannerSchema.parse(image)).toEqual(image);
    expect(BannerSchema.parse(text)).toEqual(text);
  });
});

describe("database", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;

  beforeEach(async () => {
    t = await createTestDb();
    holder.db = t.db;
    holder.role = "admin";
    revalidatePath.mockClear();
  });
  afterEach(async () => {
    await t.close();
  });

  const rows = () =>
    t.db.select().from(banner).orderBy(banner.order, banner.id);
  const add = (title: string, values: object = {}) =>
    saveBanner(input({ title, ...values }));
  const ids = async () => (await rows()).map((row) => row.id);
  const titles = async () => (await rows()).map((row) => row.title);
  const refreshed = () => {
    const paths = revalidatePath.mock.calls.map(([path]) => path);
    expect(paths).toEqual(
      expect.arrayContaining(["/", "/dashboard/banners"])
    );
  };
  const NOW = new Date("2026-12-24T13:00:00Z");

  test("database từ chối kind và color lạ", async () => {
    await expect(
      t.db.execute(
        sql`INSERT INTO banner (kind, href, "imageUrl") VALUES ('video', '/', 'x')`
      )
    ).rejects.toThrow();
    await expect(
      t.db.execute(
        sql`INSERT INTO banner (kind, href, "imageUrl", color) VALUES ('text', '/', 'x', 'red')`
      )
    ).rejects.toThrow();
  });

  test("banner mới đứng cuối, giờ form là giờ Việt Nam", async () => {
    await add("Một", { startsAt: "2026-12-24T20:00" });
    await add("Hai");

    expect(await rows()).toMatchObject([
      { title: "Một", order: 0, active: true, startsAt: NOW, endsAt: null },
      { title: "Hai", order: 1, startsAt: null },
    ]);
    refreshed();
  });

  test("sửa giữ thứ tự và trạng thái bật, đổi kiểu thì xóa ô không dùng", async () => {
    await add("Một", { endsAt: "2026-12-25T00:00" });
    const [{ id }] = await rows();
    await toggleBanner({ id, active: false });

    await saveBanner(input({ id, kind: "image", alt: "Sách mới" }));

    expect(await rows()).toMatchObject([
      {
        kind: "image",
        title: null,
        buttonLabel: null,
        alt: "Sách mới",
        endsAt: null,
        active: false,
        order: 0,
      },
    ]);
  });

  test("banner không còn", async () => {
    const gone = { error: "Không tìm thấy banner này." };
    for (const action of [
      () => saveBanner(input({ id: 999 })),
      () => toggleBanner({ id: 999, active: true }),
      () => deleteBanner({ id: 999 }),
    ]) {
      revalidatePath.mockClear();
      expect((await action())?.data).toEqual(gone);
      // Another admin deleted it: the old list must go.
      expect(revalidatePath).toHaveBeenCalledWith("/dashboard/banners");
    }
    expect(await rows()).toEqual([]);
  });

  test("bật tắt và xóa làm mới trang", async () => {
    await add("Một");
    const [{ id }] = await rows();

    revalidatePath.mockClear();
    expect((await toggleBanner({ id, active: false }))?.data?.success).toBe(
      "Đã tắt banner."
    );
    expect((await rows())[0].active).toBe(false);
    refreshed();

    revalidatePath.mockClear();
    expect((await deleteBanner({ id }))?.data?.success).toBe("Đã xóa banner.");
    expect(await rows()).toEqual([]);
    refreshed();
  });

  test("đổi thứ tự", async () => {
    await add("An");
    await add("Ba");
    await add("Ca");
    const seen = await ids();
    revalidatePath.mockClear();

    await reorderBanners({ id: seen[2], direction: "up", seen });

    expect(await titles()).toEqual(["An", "Ca", "Ba"]);
    refreshed();
  });

  test("danh sách đã cũ thì không đổi gì", async () => {
    await add("An");
    await add("Ba");
    await add("Ca");
    const seen = await ids();
    await reorderBanners({ id: seen[2], direction: "up", seen });
    const stale = {
      error: "Danh sách banner vừa thay đổi. Bạn tải lại trang rồi thử lại nhé.",
    };

    const second = await reorderBanners({
      id: seen[1],
      direction: "up",
      seen,
    });
    expect(second?.data).toEqual(stale);
    const missing = await reorderBanners({
      id: seen[0],
      direction: "down",
      seen: seen.slice(0, 2),
    });
    expect(missing?.data).toEqual(stale);
    expect(await titles()).toEqual(["An", "Ca", "Ba"]);
  });

  test.each([
    ["saveBanner", () => saveBanner(input())],
    ["toggleBanner", () => toggleBanner({ id: 1, active: false })],
    ["deleteBanner", () => deleteBanner({ id: 1 })],
    [
      "reorderBanners",
      () => reorderBanners({ id: 1, direction: "down", seen: [1, 2] }),
    ],
  ] as const)("%s: không phải admin thì bị từ chối", async (_, call) => {
    await add("An");
    await add("Ba");
    const before = await rows();
    holder.role = "user";
    revalidatePath.mockClear();
    vi.spyOn(console, "error").mockImplementation(() => {});

    const res = await call();

    expect(res?.serverError).toBe("Bạn không có quyền làm việc này");
    expect(await rows()).toEqual(before);
    expect(revalidatePath).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  const insert = (values: Partial<typeof banner.$inferInsert>) =>
    t.db.insert(banner).values({
      kind: "text",
      href: "/",
      imageUrl: PICTURE,
      ...values,
    });

  test("listLiveBanners: chỉ banner đang chạy, tối đa 5, theo order rồi id", async () => {
    await insert({ title: "tắt", active: false });
    await insert({ title: "chờ", startsAt: new Date(NOW.getTime() + 1) });
    await insert({ title: "hết", endsAt: NOW });
    await insert({ title: "cuối", order: 9 });
    for (const title of ["b", "c", "d", "e"]) await insert({ title, order: 1 });
    await insert({ title: "a", order: 0, startsAt: NOW });

    const live = await listLiveBanners(t.db, NOW);

    expect(MAX_LIVE_BANNERS).toBe(5);
    expect(live.map((row) => row.title)).toEqual(["a", "b", "c", "d", "e"]);
  });

  test("listLiveBanners chỉ trả các trường của BannerView", async () => {
    await insert({ title: "a", endsAt: new Date("2027-01-01T00:00:00Z") });

    const [row] = await listLiveBanners(t.db, NOW);

    expect(Object.keys(row).sort()).toEqual(
      [
        "alt",
        "buttonLabel",
        "color",
        "endsAt",
        "href",
        "id",
        "imageUrl",
        "kind",
        "mobileImageUrl",
        "startsAt",
        "title",
      ].sort()
    );
    expect(row).toMatchObject({
      alt: "",
      startsAt: null,
      endsAt: "2027-01-01T00:00:00.000Z",
    });
  });
});

describe("BannerSlide", () => {
  const view: BannerView = {
    id: 1,
    kind: "text",
    title: "Sổ Capybara",
    buttonLabel: "Chọn mẫu",
    href: "/san-pham/so",
    imageUrl: PICTURE,
    mobileImageUrl: null,
    alt: "",
    color: "blue",
    startsAt: null,
    endsAt: null,
  };
  const html = (values: Partial<BannerView> = {}, props: object = {}) =>
    renderToStaticMarkup(
      createElement(BannerSlide, { banner: { ...view, ...values }, ...props })
    );
  const links = (markup: string) => markup.match(/<a[\s>]/g)?.length ?? 0;

  test("chữ là HTML thật, cả ô là một link", () => {
    const markup = html();
    expect(links(markup)).toBe(1);
    expect(markup).toContain('href="/san-pham/so"');
    expect(markup).toMatch(/<h2[^>]*>Sổ Capybara<\/h2>/);
    expect(markup).toContain("Chọn mẫu");
    expect(html({}, { heading: "h3" })).toContain("<h3");
  });

  test("kiểu ảnh: mô tả là tên của link, ảnh mobile cho màn hình hẹp", () => {
    const markup = html({
      kind: "image",
      title: null,
      buttonLabel: null,
      alt: "Giảm giá sổ",
      mobileImageUrl: "https://utfs.io/f/m.webp",
    });
    expect(links(markup)).toBe(1);
    expect(markup).toContain('alt="Giảm giá sổ"');
    expect(markup).toMatch(/<source media="\(max-width: 767px\)"[^>]*m\.webp/);
    expect(markup).not.toContain("<h2");
  });

  test("ô xem trước không có link và chịu được ô trống", () => {
    for (const kind of ["text", "image"] as const) {
      const markup = html(
        { kind, title: null, buttonLabel: null, href: "", imageUrl: "" },
        { view: "mobile" }
      );
      expect(links(markup)).toBe(0);
      expect(markup).not.toContain("<img");
    }
  });
});
