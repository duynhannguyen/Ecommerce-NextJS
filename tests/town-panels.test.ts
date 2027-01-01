// @vitest-environment jsdom
import { createElement, type ReactElement } from "react";
import { act } from "react-dom/test-utils";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import SearchBox from "@/components/catalog/search-box";
import BackToTown from "@/components/checkout/back-to-town";
import VariantPicker from "@/components/product/variant-picker";
import { useTown } from "@/components/town/store";
import ProductPanel from "@/components/town/ui/product-panel";
import SearchPanel from "@/components/town/ui/search-panel";
import { useAct } from "@/components/town/use-act";
import { useCartStore } from "@/lib/client-store";
import { TOWN } from "@/lib/town/map";
import { findProduct } from "@/lib/town/rooms";
import { assignShops } from "@/lib/town/shops";
import { cat, many, product } from "./helpers/town";

// No server here: the visitor is a guest.
vi.mock("@/server/actions/enter-town", () => ({
  enterTown: async () => ({ data: { me: null } }),
}));
vi.mock("@/server/actions/town", () => ({}));
const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => "/town",
  useSearchParams: () => new URLSearchParams(),
}));
const toast = vi.hoisted(() =>
  Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
);
vi.mock("sonner", () => ({ toast }));

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root;
let host: HTMLElement;
let items: { slug: string; title: string; price: number; image: string }[];

const show = (element: ReactElement) => act(async () => root.render(element));
const variant = (id: number, label: string, stock: number | null) => ({
  id,
  label,
  color: "#0000ff",
  stock,
  images: [{ url: `https://utfs.io/f/${id}.jpg`, alt: "" }],
});
const pen = (stocks: (number | null)[] = [0, 4]) =>
  product(1, "but-viet", {
    title: "Bút gel",
    variants: stocks.map((stock, i) => variant(i + 1, `Màu ${i + 1}`, stock)),
  });
const byText = (selector: string, text: string) =>
  Array.from(document.querySelectorAll<HTMLElement>(selector)).find(
    (element) => element.textContent?.trim() === text,
  );
/** As in the game: a closed panel is not rendered. */
const Panel = ({ item }: { item: ReturnType<typeof pen> }) =>
  useTown((state) => state.panel) &&
  createElement(ProductPanel, { product: item });
const openPanel = (item = pen()) => {
  useTown.getState().open({ kind: "product", slug: item.slug });
  return show(
    createElement("div", null,
      createElement("div", { id: "town-view", tabIndex: 0 }),
      createElement(Panel, { item })),
  );
};

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  window.matchMedia = vi.fn(() => ({ matches: true })) as any;
  items = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) =>
      Response.json(url.startsWith("/api/search") ? { items } : {}),
    ),
  );
  useCartStore.setState({ lines: [], cartOpen: false });
  useTown.setState({ scene: { kind: "street" }, panel: null, near: null });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

test("bảng có tên, giá, phân loại, nút mua và link chi tiết của phân loại còn hàng", async () => {
  await openPanel();
  const dialog = document.querySelector('[role="dialog"]')!;
  expect(dialog.querySelector("h2")!.textContent).toBe("Bút gel");
  expect(dialog.textContent).toContain("26.000");
  expect(dialog.textContent).toContain("Phân loại: Màu 2");
  expect(byText("a", "Xem chi tiết")!.getAttribute("href")).toBe(
    "/product/p1?variant=2",
  );
});

test("hình của món tải ngay với ưu tiên cao, kể cả khi đổi phân loại", async () => {
  await openPanel(pen([3, 4]));
  const picture = () =>
    document.querySelector<HTMLImageElement>('img[alt^="Bút gel"]')!;
  const first = () => [
    picture().getAttribute("fetchpriority"),
    picture().getAttribute("loading"),
  ];
  expect(first()).toEqual(["high", null]);
  const second = document.querySelectorAll<HTMLInputElement>("input[type=radio]")[1];
  await act(async () => second.click());
  expect(picture().alt).toBe("Bút gel, Màu 2");
  expect(first()).toEqual(["high", null]);
});

test("đổi phân loại trong bảng không đổi địa chỉ trang", async () => {
  await openPanel(pen([3, 4]));
  const before = window.location.href;
  const second = document.querySelectorAll<HTMLInputElement>("input[type=radio]")[1];
  await act(async () => second.click());
  expect(document.body.textContent).toContain("Phân loại: Màu 2");
  expect(window.location.href).toBe(before);
});

test("thêm vào giỏ dùng giỏ của shop, và phố vẫn mở", async () => {
  await openPanel();
  await act(async () => byText("button", "Thêm vào giỏ")!.click());
  expect(useCartStore.getState().lines).toEqual([{ variantId: 2, quantity: 1 }]);
  expect(router.push).not.toHaveBeenCalled();
});

test("hết hàng thì nút là Hết hàng và bị khóa", async () => {
  await openPanel(pen([0, 0]));
  const button = byText("button", "Hết hàng") as HTMLButtonElement;
  expect(button.disabled).toBe(true);
});

test("Esc đóng bảng và focus về khung 3D", async () => {
  await openPanel();
  await act(async () =>
    document.activeElement!.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    ),
  );
  expect(useTown.getState().panel).toBeNull();
  await vi.waitFor(() =>
    expect(document.activeElement!.id).toBe("town-view"),
  );
});

const type = async (text: string) => {
  const input = document.querySelector<HTMLInputElement>('input[type="search"]')!;
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )!.set!;
  await act(async () => {
    setValue.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  return input;
};
const search = async (text: string) => {
  const input = await type(text);
  await vi.waitFor(async () => {
    await act(async () => {});
    expect(document.querySelectorAll('[role="option"]').length).toBeGreaterThan(0);
  });
  return input;
};
const found = (slug: string) => ({
  slug,
  title: `Món ${slug}`,
  price: 1000,
  image: "https://utfs.io/f/a.jpg",
});

test("chọn món trong kết quả tìm thì tới đúng tiệm, phòng và chỗ đứng", async () => {
  const shops = assignShops([cat("sach")], many(61));
  items = [found("p61")];
  useTown.getState().open({ kind: "search" });
  await show(createElement(SearchPanel, { shops }));
  await search("món");
  await act(async () =>
    document.querySelector<HTMLElement>('[role="option"]')!.click(),
  );
  const { scene, at, panel } = useTown.getState();
  expect(scene).toEqual({ kind: "shop", shopKey: "sach", room: 1 });
  expect(at).toEqual(findProduct(shops, "p61")!.slot.stand);
  expect(panel).toBeNull();
  expect(router.push).not.toHaveBeenCalled();
});

test("món chưa có trong phố thì mở trang của món đó", async () => {
  items = [found("moi-toanh")];
  useTown.getState().open({ kind: "search" });
  await show(createElement(SearchPanel, { shops: [] }));
  await search("mới");
  await act(async () =>
    document.querySelector<HTMLElement>('[role="option"]')!.click(),
  );
  expect(router.push).toHaveBeenCalledWith("/product/moi-toanh");
});

const submit = (input: HTMLInputElement) =>
  act(async () => {
    input.form!.dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true }),
    );
  });

test("Enter trong ô tìm của phố chọn kết quả đầu, không rời phố", async () => {
  items = [found("p1"), found("p2")];
  const onPick = vi.fn();
  await show(createElement(SearchBox, { onPick }));
  await submit(await search("món"));
  expect(onPick).toHaveBeenCalledWith("p1");
  expect(router.push).not.toHaveBeenCalled();
});

test("Enter trước khi có kết quả: chờ rồi chọn món đầu", async () => {
  items = [found("p1"), found("p2")];
  const onPick = vi.fn();
  await show(createElement(SearchBox, { onPick }));
  await submit(await type("món"));
  expect(onPick).not.toHaveBeenCalled();
  await vi.waitFor(async () => {
    await act(async () => {});
    expect(onPick).toHaveBeenCalledWith("p1");
  });
  expect(onPick).toHaveBeenCalledTimes(1);
});

test("Enter rồi gõ tiếp thì không tự chọn", async () => {
  items = [found("p1")];
  const onPick = vi.fn();
  await show(createElement(SearchBox, { onPick }));
  await submit(await type("món"));
  await search("món khác");
  expect(onPick).not.toHaveBeenCalled();
});

test("tìm lỗi thì Enter tìm lại", async () => {
  const fail = vi.fn(async () => new Response(null, { status: 500 }));
  const works = globalThis.fetch;
  vi.stubGlobal("fetch", fail);
  items = [found("p1")];
  const onPick = vi.fn();
  await show(createElement(SearchBox, { onPick }));
  const input = await type("món");
  await vi.waitFor(async () => {
    await act(async () => {});
    expect(document.body.textContent).toContain("Chưa tìm được");
  });
  vi.stubGlobal("fetch", works);
  await submit(input);
  await vi.waitFor(async () => {
    await act(async () => {});
    expect(onPick).toHaveBeenCalledWith("p1");
  });
  expect(fail).toHaveBeenCalledTimes(1);
});

test("Esc trong ô tìm: đóng gợi ý, rồi xóa chữ, rồi mới đóng bảng", async () => {
  items = [found("p1")];
  useTown.getState().open({ kind: "search" });
  await show(createElement(SearchPanel, { shops: [] }));
  const input = await search("món");
  const escape = () =>
    act(async () => {
      input.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Escape",
          bubbles: true,
          cancelable: true,
        }),
      );
    });
  await escape();
  expect(useTown.getState().panel).not.toBeNull();
  expect(input.getAttribute("aria-expanded")).toBe("false");
  expect(input.value).toBe("món");
  await escape();
  expect(useTown.getState().panel).not.toBeNull();
  expect(input.value).toBe("");
  await escape();
  expect(useTown.getState().panel).toBeNull();
});

test("ô tìm trên header và bộ chọn phân loại vẫn chạy như cũ", async () => {
  items = [found("p1")];
  await show(createElement(SearchBox));
  await submit(await search("món"));
  expect(router.push).toHaveBeenCalledWith(`/search?q=${encodeURIComponent("món")}`);

  const variants = pen([3, 4]).variants;
  await show(createElement(VariantPicker, { variants, selected: variants[0] }));
  await act(async () =>
    document.querySelectorAll<HTMLInputElement>("input[type=radio]")[1].click(),
  );
  expect(new URL(window.location.href).searchParams.get("variant")).toBe("2");
});

test("trang cảm ơn chỉ có link Về phố khi tab này đã vào phố", async () => {
  await show(createElement(BackToTown));
  expect(byText("a", "Về phố")).toBeUndefined();
  sessionStorage.setItem("from-town", "1");
  await show(createElement(BackToTown, { key: "again" }));
  expect(byText("a", "Về phố")!.getAttribute("href")).toBe("/town");
});

test("vào tiệm, ra phố, sang phòng: đúng cảnh và đúng chỗ", async () => {
  const shops = assignShops([cat("sach")], many(61));
  let use!: ReturnType<typeof useAct>;
  const Probe = () => {
    use = useAct(shops);
    return null;
  };
  await show(createElement(Probe));
  const { getState } = useTown;
  use({ kind: "shop", shopKey: "sach", name: "Sách" });
  expect(getState().scene).toEqual({ kind: "shop", shopKey: "sach", room: 0 });
  const { at: entered } = getState();
  use({ kind: "room", room: 1 });
  expect(getState().scene).toMatchObject({ room: 1 });
  // The player moves only when the place is a new object: it is the same place
  // in every room.
  expect(getState().at).toEqual(entered);
  expect(getState().at).not.toBe(entered);
  use({ kind: "exit", room: 1 });
  expect(getState().scene).toMatchObject({ room: 0 });
  use({ kind: "exit", room: 0 });
  expect(getState().scene).toEqual({ kind: "street" });
  expect(getState().at).toEqual(TOWN.plots[0].door);
  use({ kind: "counter" });
  expect(useCartStore.getState().cartOpen).toBe(true);
  use({ kind: "house" });
  expect(getState().scene).toEqual({ kind: "home" });
  use({ kind: "leave-home" });
  expect(getState().scene).toEqual({ kind: "street" });
  expect(getState().at).toEqual(TOWN.house.door);
});
