// @vitest-environment jsdom
import { createElement } from "react";
import { act } from "react-dom/test-utils";
import { createRoot, hydrateRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import BannerCarousel from "@/components/home/banner-carousel";
import Hero from "@/components/home/hero";
import Shelf from "@/components/home/shelf";
import type { BannerView } from "@/lib/banner";
import { buildShelves, fallbackBanner, readBanners } from "@/lib/home";
import type { Db } from "@/server/db-types";
import type { CategoryView, ProductCard } from "@/server/catalog/types";

const category = (
  id: number,
  extra: Partial<CategoryView> = {},
): CategoryView => ({
  id,
  name: `Danh mục ${id}`,
  slug: `dm-${id}`,
  color: "pink",
  description: null,
  image: null,
  productCount: 2,
  ...extra,
});

const product = (id: number, categoryId = 1, picture = true): ProductCard => ({
  id,
  slug: `sp-${id}`,
  title: `Món ${id}`,
  price: 26000,
  category: {
    id: categoryId,
    name: `Danh mục ${categoryId}`,
    slug: `dm-${categoryId}`,
    color: "pink",
  },
  variants: [
    { id: id * 10, label: "A", color: "#fff", stock: null, images: [] },
    {
      id: id * 10 + 1,
      label: "B",
      color: "#fff",
      stock: null,
      images: picture
        ? [{ url: `https://utfs.io/f/${id}.webp`, alt: `Món ${id}, B` }]
        : [],
    },
  ],
  tags: [],
  createdAt: "2026-12-01T00:00:00.000Z",
});

test("kệ: bỏ danh mục dưới 2 món, mỗi kệ tối đa 4, giữ thứ tự", () => {
  const products = [
    ...[1, 2, 3, 4, 5, 6].map((id) => product(id, 2)),
    product(7, 1),
    product(8, 3),
    product(9, 3),
  ];
  const shelves = buildShelves(
    [category(1), category(2), category(3), category(4)],
    products,
  );
  expect(
    shelves.map((s) => [s.category.id, s.products.map((p) => p.id)]),
  ).toEqual([
    [2, [1, 2, 3, 4]],
    [3, [8, 9]],
  ]);
});

test("banner thay thế: từ món mới nhất, không có món thì null", () => {
  expect(fallbackBanner([])).toBeNull();
  expect(fallbackBanner([product(9, 1, false)])).toBeNull();
  // The newest product has no picture: the next one with a picture.
  expect(fallbackBanner([product(9, 1, false), product(5)])).toMatchObject({
    kind: "text",
    title: "Món 5",
    buttonLabel: "Xem ngay",
    href: "/product/sp-5",
    imageUrl: "https://utfs.io/f/5.webp",
    endsAt: null,
  });
});

test("đọc banner lỗi thì trang chủ vẫn chạy và có ghi log", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const db = {
    select() {
      throw new Error("secret connection text");
    },
  } as unknown as Db;
  await expect(readBanners(db, new Date())).resolves.toEqual([]);
  expect(log).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(log.mock.calls)).not.toContain("secret");
  log.mockRestore();
});

const banner = (id: number, extra: Partial<BannerView> = {}): BannerView => ({
  id,
  kind: "text",
  title: `Tiêu đề ${id}`,
  buttonLabel: "Xem ngay",
  href: `/product/sp-${id}`,
  imageUrl: `https://utfs.io/f/b${id}.webp`,
  mobileImageUrl: null,
  alt: "",
  color: "blue",
  startsAt: null,
  endsAt: null,
  ...extra,
});

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root;
let host: HTMLElement;
let reduced = false;
let hidden = false;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-24T00:00:00.000Z"));
  reduced = false;
  hidden = false;
  window.matchMedia = ((query: string) => ({
    matches: reduced,
    media: query,
    addEventListener() {},
    removeEventListener() {},
  })) as any;
  Object.defineProperty(document, "hidden", {
    configurable: true,
    get: () => hidden,
  });
  // jsdom has no layout: a slide is 300px wide.
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get: () => 300,
  });
  HTMLElement.prototype.scrollTo = function (options: any) {
    this.scrollLeft = options.left;
  };
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

const fallback = banner(0, { title: "Món mới" });
const carousel = (banners: BannerView[]) =>
  createElement(BannerCarousel, { banners, fallback });
const show = async (banners: BannerView[]) => {
  await act(async () => root.render(carousel(banners)));
};
const slides = () =>
  Array.from(host.querySelectorAll<HTMLElement>("[data-slide]"));
/** The position of the slide that is not inert. */
const current = () => slides().findIndex((s) => !s.hasAttribute("inert"));
const named = (name: string) =>
  host.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`);
const tick = async (ms: number) => {
  await act(async () => {
    vi.advanceTimersByTime(ms);
  });
};
const click = async (element: HTMLElement) => {
  await act(async () => element.click());
};
const fire = async (element: Element | Document, event: Event) => {
  await act(async () => {
    element.dispatchEvent(event);
  });
};
const three = [banner(1), banner(2), banner(3)];

test("HTML từ server có mọi slide, không slide nào bị khóa, không có nút", () => {
  const page = document.createElement("div");
  page.innerHTML = renderToStaticMarkup(carousel(three));
  expect(page.querySelectorAll("a")).toHaveLength(3);
  expect(page.querySelectorAll("button, [inert]")).toHaveLength(0);
  const images = Array.from(page.querySelectorAll("img"));
  expect(images.map((i) => i.getAttribute("loading"))).toEqual([
    "eager",
    "lazy",
    "lazy",
  ]);
  expect(images.map((i) => i.getAttribute("fetchpriority"))).toEqual([
    "high",
    "low",
    "low",
  ]);
});

test("chỉ slide đang hiện nhận focus, chấm chọn slide", async () => {
  await show(three);
  expect(slides().map((s) => s.hasAttribute("inert"))).toEqual([
    false,
    true,
    true,
  ]);
  await click(named("Banner 3 trong 3")!);
  expect(current()).toBe(2);
  expect(named("Banner 3 trong 3")!.getAttribute("aria-current")).toBe("true");
});

test("vuốt xong thì slide đang hiện đổi theo", async () => {
  await show(three);
  const track = slides()[0].parentElement!;
  track.scrollLeft = 300;
  await fire(track, new Event("scroll"));
  await tick(150);
  expect(current()).toBe(1);
});

test("tự chuyển sau 6 giây và quay vòng; vùng đọc tắt khi đang chạy", async () => {
  await show(three);
  const status = host.querySelector("[aria-live]")!;
  expect(status.getAttribute("aria-live")).toBe("off");
  await tick(5999);
  expect(current()).toBe(0);
  await tick(1);
  expect(current()).toBe(1);
  await tick(6000);
  await tick(6000);
  expect(current()).toBe(0);
});

test("nút tạm dừng dừng hẳn cho tới khi bấm chạy", async () => {
  await show(three);
  await click(named("Tạm dừng banner")!);
  expect(host.querySelector("[aria-live]")!.getAttribute("aria-live")).toBe(
    "polite",
  );
  await tick(30000);
  expect(current()).toBe(0);
  // Focus is still on the button: the order of the customer wins.
  await act(async () => named("Chạy banner")!.focus());
  await click(named("Chạy banner")!);
  await tick(6000);
  expect(current()).toBe(1);
});

test("dừng khi rê chuột, khi focus bên trong và khi tab bị ẩn", async () => {
  await show(three);
  const region = host.querySelector("section")!;
  const pointer = (type: string) =>
    Object.assign(new MouseEvent(type, { bubbles: true }), {
      pointerType: "mouse",
    });

  await fire(region, pointer("pointerover"));
  await tick(30000);
  expect(current()).toBe(0);
  await fire(region, pointer("pointerout"));
  await tick(6000);
  expect(current()).toBe(1);

  await act(async () => slides()[1].querySelector("a")!.focus());
  await tick(30000);
  expect(current()).toBe(1);
  await act(async () => (document.activeElement as HTMLElement).blur());
  await tick(6000);
  expect(current()).toBe(2);

  hidden = true;
  await fire(document, new Event("visibilitychange"));
  await tick(30000);
  expect(current()).toBe(2);
  hidden = false;
  await fire(document, new Event("visibilitychange"));
  await tick(6000);
  expect(current()).toBe(0);
});

test("giảm chuyển động: không tự chạy, không có nút dừng", async () => {
  reduced = true;
  await show(three);
  expect(named("Tạm dừng banner")).toBeNull();
  await tick(30000);
  expect(current()).toBe(0);
  expect(named("Banner 2 trong 3")).not.toBeNull();
});

test("vuốt trước khi trang chạy script thì slide đang thấy không bị khóa", async () => {
  const server = document.body.appendChild(document.createElement("div"));
  server.innerHTML = renderToStaticMarkup(carousel(three));
  server.querySelector("[data-slide]")!.parentElement!.scrollLeft = 300;
  let hydrated!: Root;
  await act(async () => {
    hydrated = hydrateRoot(server, carousel(three));
  });
  expect(
    Array.from(server.querySelectorAll("[data-slide]"), (s) =>
      s.hasAttribute("inert"),
    ),
  ).toEqual([true, false, true]);
  act(() => hydrated.unmount());
  server.remove();
});

test("ngón tay đang chạm thì không tự chuyển", async () => {
  await show(three);
  const region = host.querySelector("section")!;
  await fire(region, new Event("touchstart", { bubbles: true }));
  await tick(30000);
  expect(current()).toBe(0);
  await fire(region, new Event("touchend", { bubbles: true }));
  await tick(6000);
  expect(current()).toBe(1);
});

test("một banner thì không có điều khiển", async () => {
  await show([banner(1)]);
  expect(host.querySelectorAll("button")).toHaveLength(0);
  expect(current()).toBe(0);
});

test("banner hết hạn bị bỏ lúc mở trang và đúng giờ kết thúc", async () => {
  await show([
    banner(1, { endsAt: "2026-12-23T23:59:00.000Z" }),
    banner(2, { endsAt: "2026-12-24T00:00:10.000Z" }),
    banner(3),
  ]);
  expect(slides()).toHaveLength(2);
  await tick(10000);
  expect(slides()).toHaveLength(1);
  expect(host.textContent).toContain("Tiêu đề 3");
});

test("mọi banner hết hạn thì hiện banner thay thế", async () => {
  await show([banner(1, { endsAt: "2026-12-23T00:00:00.000Z" })]);
  expect(slides()).toHaveLength(1);
  expect(host.textContent).toContain("Món mới");
});

const hero = (categories: CategoryView[], products: ProductCard[]) => {
  const page = document.createElement("div");
  page.innerHTML = renderToStaticMarkup(
    createElement(Hero, {
      banners: [banner(1)],
      fallback,
      categories,
      products,
    }),
  );
  return page;
};
const tiles = (page: HTMLElement) =>
  Array.from(page.querySelectorAll<HTMLAnchorElement>("a[data-tile]"));

test("ô danh mục: 4 danh mục đầu có hàng, ảnh danh mục hoặc ảnh món mới nhất", () => {
  const page = hero(
    [
      category(1, { image: "https://utfs.io/f/dm1.webp" }),
      category(2),
      category(3, { productCount: 0 }),
      category(4),
      category(5),
      category(6),
    ],
    [product(9, 2), product(8, 2)],
  );
  expect(tiles(page).map((a) => a.getAttribute("href"))).toEqual([
    "/categories/dm-1",
    "/categories/dm-2",
    "/categories/dm-4",
    "/categories/dm-5",
  ]);
  const pictures = tiles(page).map((a) => a.querySelector("img"));
  expect(pictures[0]!.getAttribute("src")).toContain("dm1.webp");
  expect(pictures[1]!.getAttribute("src")).toContain("9.webp");
  expect(pictures[1]!.getAttribute("alt")).toBe("");
  expect(pictures[2]).toBeNull();
});

test("không có banner thì ô lớn là banner thay thế", () => {
  const page = document.createElement("div");
  page.innerHTML = renderToStaticMarkup(
    createElement(Hero, {
      banners: [],
      fallback,
      categories: [],
      products: [],
    }),
  );
  expect(page.querySelector("h2")!.textContent).toBe("Món mới");
});

test("kệ: tiêu đề h2, món h3, ảnh không ưu tiên, link có tên danh mục", () => {
  const page = document.createElement("div");
  page.innerHTML = renderToStaticMarkup(
    createElement(Shelf, {
      title: "Sách",
      href: "/categories/sach",
      products: [product(1), product(2)],
    }),
  );
  expect(page.querySelector("h2")!.textContent).toBe("Sách");
  expect(page.querySelectorAll("h3")).toHaveLength(2);
  expect(
    page.querySelector('a[href="/categories/sach"]')!.textContent,
  ).toBe("Xem tất cả Sách");
  expect(
    page.querySelectorAll('img[loading="eager"], img[fetchpriority="high"]'),
  ).toHaveLength(0);
});
