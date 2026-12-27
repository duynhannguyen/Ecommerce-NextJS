// @vitest-environment jsdom
import { createElement } from "react";
import { act } from "react-dom/test-utils";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { toast } from "sonner";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import ProductCard from "@/components/catalog/product-card";
import ProductGrid from "@/components/catalog/product-grid";
import Price from "@/components/product/price";
import { useCartStore } from "@/lib/client-store";
import { flyToCart } from "@/lib/motion/fly-to-cart";
import { pictureShape } from "@/lib/tile-color";
import type {
  ProductCard as Card,
  VariantView,
} from "@/server/catalog/types";

vi.mock("@/lib/motion/fly-to-cart", () => ({ flyToCart: vi.fn() }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const variant = (
  id: number,
  stock: number | null = null,
  label = `Màu ${id}`,
): VariantView => ({
  id,
  label,
  color: "#ffffff",
  stock,
  images: [{ url: `https://utfs.io/f/${id}.webp`, alt: `Sổ, ${label}` }],
});

const product = (variants = [variant(1)], extra: Partial<Card> = {}): Card => ({
  id: 7,
  slug: "so",
  title: "Sổ",
  price: 26000,
  category: { id: 1, name: "Sổ tay", slug: "so-tay", color: "pink" },
  variants,
  tags: [],
  createdAt: "2026-12-01T00:00:00.000Z",
  ...extra,
});

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root;
let host: HTMLElement;

const card = (value: Card) => createElement(ProductCard, { product: value });
const show = async (value: Card) => {
  await act(async () => root.render(card(value)));
};
const server = (value: Card) => {
  const page = document.createElement("div");
  page.innerHTML = renderToStaticMarkup(card(value));
  return page;
};
const button = () => host.querySelector("button")!;
const radios = () =>
  Array.from(host.querySelectorAll<HTMLInputElement>("input[type=radio]"));
const click = async (element: HTMLElement) => {
  await act(async () => element.click());
};
const quantity = (id: number) =>
  useCartStore.getState().lines.find((line) => line.variantId === id)?.quantity;

beforeEach(() => {
  vi.mocked(toast.error).mockClear();
  vi.mocked(flyToCart).mockClear();
  useCartStore.setState({ lines: [] });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.useRealTimers();
});

test("HTML từ server: link, tên, giá, ảnh; không có nút chết", () => {
  const page = server(product([variant(1), variant(2)]));
  const [link] = Array.from(page.querySelectorAll("a"));
  expect(link.getAttribute("href")).toBe("/product/so");
  expect(link.querySelector("img")).not.toBeNull();
  expect(link.querySelector("h2")!.textContent).toBe("Sổ");
  expect(link.querySelector("button, input")).toBeNull();
  expect(page.textContent).toContain("26.000");
  expect(page.querySelector("button")).toBeNull();
  expect(page.querySelector("input")).toBeNull();
  // Without JavaScript the add button is a link to the product.
  const add = Array.from(page.querySelectorAll("a")).at(-1)!;
  expect(add.textContent).toBe("Thêm vào giỏ");
  expect(add.getAttribute("href")).toBe("/product/so");
});

test("hết hàng: nút khóa ngay trong HTML từ server, có nhãn trên ảnh và không làm mờ", () => {
  const page = server(product([variant(1, 0)]));
  const add = page.querySelector("button")!;
  expect(add.disabled).toBe(true);
  expect(add.textContent).toBe("Hết hàng");
  const img = page.querySelector("img")!;
  const tile = img.parentElement!.parentElement!;
  const wrapper = tile.parentElement!;
  expect(wrapper.classList).not.toContain("opacity-55");
  expect(tile.classList).not.toContain("opacity-55");
  expect(img.classList).not.toContain("opacity-55");
  expect(tile.textContent).toContain("Hết hàng");
});

test("một phân loại thì không có chấm màu", async () => {
  await show(product());
  expect(radios()).toHaveLength(0);
});

test("chấm màu: tối đa 5, rồi +N là link tới sản phẩm", async () => {
  await show(product([1, 2, 3, 4, 5, 6, 7].map((id) => variant(id))));
  expect(radios().map((input) => input.getAttribute("aria-label"))).toEqual([
    "Màu 1",
    "Màu 2",
    "Màu 3",
    "Màu 4",
    "Màu 5",
  ]);
  expect(new Set(radios().map((input) => input.name)).size).toBe(1);
  const more = Array.from(host.querySelectorAll("a")).find(
    (link) => link.textContent === "+2",
  )!;
  expect(more.getAttribute("href")).toBe("/product/so");
});

test("phân loại đang chọn luôn có chấm, kể cả khi đứng sau chấm thứ 5", async () => {
  const soldOut = [1, 2, 3, 4, 5].map((id) => variant(id, 0));
  await show(product([...soldOut, variant(6), variant(7)]));
  expect(radios().find((input) => input.checked)!.ariaLabel).toBe("Màu 6");
  expect(radios()).toHaveLength(5);
});

test("chọn chấm màu đổi ảnh, tên phân loại và nhãn tồn", async () => {
  await show(product([variant(1), variant(2, 3), variant(3, 0)]));
  expect(host.textContent).not.toContain("Còn 3");
  await click(radios()[1]);
  // The old picture stays until the new one is there: never an empty tile.
  const sources = () =>
    Array.from(host.querySelectorAll("img"), (img) => img.getAttribute("src")!);
  expect(sources()).toHaveLength(2);
  expect(sources()[0]).toContain("1.webp");
  await act(async () => {
    host.querySelectorAll("img")[1].dispatchEvent(new Event("load"));
  });
  expect(sources()).toHaveLength(1);
  expect(sources()[0]).toContain("2.webp");
  expect(host.textContent).toContain("Màu 2");
  expect(host.textContent).toContain("Còn 3");
  await click(radios()[2]);
  expect(radios()[2].getAttribute("aria-label")).toBe("Màu 3, hết hàng");
  expect(button().disabled).toBe(true);
  expect(button().textContent).toBe("Hết hàng");
});

test("nhãn Còn N chỉ cho tồn từ 1 đến 5", async () => {
  for (const [stock, shown] of [
    [null, false],
    [0, false],
    [1, true],
    [5, true],
    [6, false],
  ] as const) {
    const text = server(product([variant(1, stock)])).textContent!;
    expect(/Còn \d/.test(text)).toBe(shown);
  }
});

test("bấm nút: giỏ đổi ngay, ảnh bay, nút ghi Đã thêm trong 1,3 giây", async () => {
  vi.useFakeTimers();
  await show(product([variant(1), variant(2)]));
  await click(button());
  expect(quantity(1)).toBe(1);
  expect(flyToCart).toHaveBeenCalledTimes(1);
  expect(
    vi.mocked(flyToCart).mock.calls[0][0].querySelector("img"),
  ).not.toBeNull();
  expect(button().textContent).toBe("Đã thêm");
  expect(button().getAttribute("aria-label")).toBe("Đã thêm: Sổ - Màu 1");
  // The header already says the new number.
  expect(toast.success).not.toHaveBeenCalled();
  expect(host.querySelector("[aria-live], [role=status]")).toBeNull();
  await act(async () => vi.advanceTimersByTime(1299));
  expect(button().textContent).toBe("Đã thêm");
  await act(async () => vi.advanceTimersByTime(1));
  expect(button().textContent).toBe("Thêm vào giỏ");
  expect(button().getAttribute("aria-label")).toBe("Thêm vào giỏ: Sổ - Màu 1");
});

test("bấm 10 lần thật nhanh: đúng 10", async () => {
  await show(product());
  for (let i = 0; i < 10; i++) await click(button());
  expect(quantity(1)).toBe(10);
});

test("thêm quá tồn: Tiệm chỉ còn N", async () => {
  await show(product([variant(1, 2)]));
  for (let i = 0; i < 4; i++) await click(button());
  expect(quantity(1)).toBe(2);
  expect(flyToCart).toHaveBeenCalledTimes(2);
  expect(toast.error).toHaveBeenLastCalledWith("Tiệm chỉ còn 2", {
    id: "/product/so#1",
  });
});

test("tồn không theo dõi: dừng ở 99 món", async () => {
  useCartStore.setState({ lines: [{ variantId: 1, quantity: 99 }] });
  await show(product());
  await click(button());
  expect(quantity(1)).toBe(99);
  expect(vi.mocked(toast.error).mock.calls[0][0]).toBe(
    "Mỗi món chỉ mua tối đa 99.",
  );
});

test("giỏ đủ 50 món khác nhau thì báo", async () => {
  useCartStore.setState({
    lines: Array.from({ length: 50 }, (_, i) => ({
      variantId: i + 100,
      quantity: 1,
    })),
  });
  await show(product());
  await click(button());
  expect(quantity(1)).toBeUndefined();
  expect(vi.mocked(toast.error).mock.calls[0][0]).toContain("50 món");
});

test("ảnh sản phẩm nằm trên nền trắng, không phải nền màu danh mục", async () => {
  await show(product());
  const tile = host.querySelector("img")!.parentElement!.parentElement!;
  expect(tile.classList).toContain("bg-white");
  expect(tile.classList).not.toContain("bg-tile-pink");
});

test("ảnh hỏng thì còn nền màu và tên", async () => {
  await show(product());
  await act(async () => {
    host.querySelector("img")!.dispatchEvent(new Event("error"));
  });
  expect(host.querySelector("img")).toBeNull();
  expect(host.querySelector(".bg-tile-pink")!.textContent).toContain("Sổ");
});

test("lưới: 2 ảnh đầu được ưu tiên, 4 ảnh đầu không tải lười", () => {
  const products = [1, 2, 3, 4, 5].map((id) =>
    product([variant(id)], { id, slug: `so-${id}` }),
  );
  const page = document.createElement("div");
  page.innerHTML = renderToStaticMarkup(
    createElement(ProductGrid, { products }),
  );
  const images = Array.from(page.querySelectorAll("img"));
  expect(images.map((img) => img.getAttribute("loading") !== "lazy")).toEqual([
    true,
    true,
    true,
    true,
    false,
  ]);
  expect(
    images.map((img) => img.getAttribute("fetchpriority") === "high"),
  ).toEqual([true, true, false, false, false]);
});

test("sách và sổ phủ kín bìa, còn lại giữ nguyên hình", () => {
  expect(pictureShape("sach")).toMatchObject({ fit: "cover" });
  expect(pictureShape("so-tay")).toMatchObject({ fit: "cover" });
  expect(pictureShape("but-viet")).toEqual({ fit: "contain" });
  expect(pictureShape(undefined)).toEqual({ fit: "contain" });
});

test("giá gốc gạch ngang chỉ khi cao hơn giá bán", () => {
  const html = (listPrice?: number) =>
    renderToStaticMarkup(createElement(Price, { value: 26000, listPrice }));
  expect(html(30000)).toMatch(/<s[ >]/);
  expect(html(30000)).toContain("text-sale");
  expect(html(26000)).not.toMatch(/<s[ >]/);
  expect(html()).toContain("font-display");
  expect(html()).toContain("tabular-nums");
});
