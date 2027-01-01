// @vitest-environment jsdom
import { createElement, type ReactElement } from "react";
import { act } from "react-dom/test-utils";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import TownLoader from "@/components/town/town-loader";
import ProductPanel from "@/components/town/ui/product-panel";
import QuestPanel from "@/components/town/ui/quest-panel";
import {
  holdPictures,
  pictureUrl,
  questPicture,
} from "@/components/town/pictures";
import { useTown } from "@/components/town/store";
import { useNearPicture } from "@/components/town/use-near-picture";
import type { Interaction } from "@/lib/town/interactions";
import { assignShops } from "@/lib/town/shops";
import { cat, product } from "./helpers/town";

vi.mock("@/components/town/town-game", () => ({ default: () => null }));
vi.mock("@/server/actions/enter-town", () => ({ enterTown: vi.fn() }));
vi.mock("@/server/actions/town", () => ({}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/town",
  useSearchParams: () => new URLSearchParams(),
}));

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root;
let loaded: HTMLImageElement[];

const variant = (id: number, stock: number | null) => ({
  id,
  label: `Màu ${id}`,
  color: "#0000ff",
  stock,
  images: [1, 2].map((n) => ({ url: `https://utfs.io/f/${id}-${n}.jpg`, alt: "" })),
});
const pen = product(1, "but-viet", {
  title: "Bút gel",
  variants: [variant(1, 0), variant(2, 4)],
});
const book = product(5, "sach", { title: "Một cuốn sách" });

const show = (element: ReactElement) => act(async () => root.render(element));
const openTown = (webGL: boolean) => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    webGL ? ({} as any) : null,
  );
  return show(
    createElement(TownLoader, { shops: [], newest: [pen, book], banners: [] }),
  );
};
const sources = () => loaded.map(({ src, srcset }) => srcset || src);

beforeEach(() => {
  loaded = [];
  vi.stubGlobal(
    "Image",
    function () {
      const image = document.createElement("img");
      loaded.push(image);
      return image;
    },
  );
  document.body.innerHTML = "<main></main>";
  root = createRoot(document.querySelector("main")!);
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test("vào phố là tải sẵn đúng hình mà bảng của món ở quảng trường sẽ hiện", async () => {
  await openTown(true);
  const ready = sources();
  expect(ready.length).toBeGreaterThan(0);
  for (const item of [pen, book]) {
    await show(createElement(ProductPanel, { product: item }));
    const picture = document.querySelector<HTMLImageElement>(
      `img[alt^="${item.title}"]`,
    );
    expect(ready).toContain(picture!.srcset);
  }
});

test("mỗi phân loại một hình, không tải trùng, và nhường đường cho phần 3D", async () => {
  await openTown(true);
  const all = sources().join(" ");
  expect(all).toContain("1-1.jpg");
  expect(all).toContain("2-1.jpg");
  expect(all).not.toContain("-2.jpg");
  expect(new Set(sources()).size).toBe(loaded.length);
  expect(
    loaded.every((image) => image.getAttribute("fetchpriority") === "low"),
  ).toBe(true);
});

test("sách còn có bìa trên kệ, tải theo đúng cách mà three.js đọc lại", async () => {
  await openTown(true);
  const covers = loaded.filter((image) => image.crossOrigin === "anonymous");
  expect(covers.map((image) => image.getAttribute("src"))).toEqual([
    pictureUrl("https://utfs.io/f/5.jpg"),
  ]);
});

test("máy không mở được phố thì không tải hình nào", async () => {
  await openTown(false);
  expect(loaded).toEqual([]);
});

test("hình món Thỏ Bông tìm cũng đúng hình mà bảng của Thỏ Bông hiện", async () => {
  holdPictures(questPicture(pen));
  await show(
    createElement(QuestPanel, {
      quest: { item: pen, shop: undefined, accepted: false, done: false },
    }),
  );
  expect(sources()).toEqual([
    document.querySelector<HTMLImageElement>("img")!.srcset,
  ]);
});

describe("món ở gần", () => {
  const shops = assignShops([cat("but-viet"), cat("sach")], [pen, book]);
  const Near = () => {
    useNearPicture(shops);
    return null;
  };
  const standAt = (slug: string): Interaction => ({
    kind: "product",
    slug,
    title: "",
    price: 0,
    soldOut: false,
  });
  const walk = (near: Interaction | null) =>
    act(async () => useTown.getState().setNear(near));
  beforeEach(() => useTown.setState({ near: null, panel: null }));

  test("tới gần món nào thì tải đúng hình mà bảng của món đó sẽ hiện, với ưu tiên cao", async () => {
    await show(createElement(Near));
    expect(loaded).toEqual([]);
    for (const item of [pen, book]) {
      loaded = [];
      await walk(standAt(item.slug));
      const ready = sources();
      expect(loaded.map((i) => i.getAttribute("fetchpriority"))).toEqual(["high"]);
      await show(createElement(ProductPanel, { product: item }));
      const picture = document.querySelector<HTMLImageElement>(
        `img[alt^="${item.title}"]`,
      );
      expect(ready).toEqual([picture!.srcset]);
      await show(createElement(Near));
    }
  });

  test("quay lại món cũ không tải lại, và chỗ không có món thì không tải", async () => {
    await show(createElement(Near));
    await walk(standAt(pen.slug));
    await walk({ kind: "keeper" });
    await walk(null);
    await walk(standAt("khong-co"));
    await walk(standAt(pen.slug));
    expect(loaded).toHaveLength(1);
  });

  test("rời phố thì thôi nghe", async () => {
    await show(createElement(Near));
    await show(createElement("div"));
    await walk(standAt(pen.slug));
    expect(loaded).toEqual([]);
  });
});
