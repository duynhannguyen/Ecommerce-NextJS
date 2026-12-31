// @vitest-environment jsdom
import { createElement } from "react";
import { act } from "react-dom/test-utils";
import { createRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useTown } from "@/components/town/store";
import TownLoader from "@/components/town/town-loader";
import { TOWN } from "@/lib/town/map";
import { assignShops } from "@/lib/town/shops";
import { revalidateBanners, revalidateCatalog } from "@/server/catalog/revalidate";
import { cat, product } from "./helpers/town";

const game = vi.hoisted(() => ({ crash: false, lose: () => {} }));
vi.mock("@/components/town/town-game", () => ({
  default: ({ onLost }: { onLost(): void }) => {
    if (game.crash) throw new Error("no shader");
    game.lose = onLost;
    return createElement("div", { id: "game" });
  },
}));
vi.mock("@react-three/fiber", () => ({ Canvas: () => null, useFrame: () => {}, useThree: () => null }));
const revalidatePath = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ revalidatePath }));

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root;
let host: HTMLElement;

const data = {
  shops: assignShops([cat("sach")], [product(1)]),
  newest: [product(1)],
  banners: [],
};
const webGL = (works: boolean) =>
  vi
    .spyOn(HTMLCanvasElement.prototype, "getContext")
    .mockReturnValue(works ? ({} as any) : null);
const show = async () => {
  await act(async () => root.render(createElement(TownLoader, data)));
  await vi.waitFor(async () => {
    await act(async () => {});
    expect(document.body.textContent).not.toContain("Đang mở phố");
  });
};
const failed = () => {
  expect(host.textContent).toContain("Máy của bạn chưa mở được phố 3D.");
  expect(host.querySelector("#game")).toBeNull();
  const home = Array.from(host.querySelectorAll("a")).find(
    (link) => link.textContent === "Về shop thường",
  );
  expect(home?.getAttribute("href")).toBe("/");
};
const isInert = () =>
  Array.from(document.querySelectorAll("header, footer")).map((element) =>
    element.hasAttribute("inert"),
  );

beforeEach(() => {
  game.crash = false;
  document.body.innerHTML =
    "<header data-site-header></header><main></main><footer></footer>";
  host = document.querySelector("main")!;
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.restoreAllMocks();
});

test("HTML của server có tiêu đề và link tới từng danh mục", () => {
  const html = renderToString(createElement(TownLoader, data));
  expect(html).toContain("<h1");
  expect(html).toContain("Phố Gấp Trang");
  expect(html).toContain('href="/categories/sach"');
});

test("tiệm chưa có hàng ghi là sắp có hàng, không ghi 0 món", () => {
  const shops = assignShops([cat("hoa-cu")], []);
  const html = renderToString(createElement(TownLoader, { ...data, shops }));
  expect(html).toContain("sắp có hàng");
  expect(html).not.toContain("0 món");
});

test("có WebGL thì mở phố; header và footer chỉ inert trong lúc đó", async () => {
  webGL(true);
  await show();
  expect(host.querySelector("#game")).not.toBeNull();
  expect(isInert()).toEqual([true, true]);
  await act(async () => root.render(null));
  expect(isInert()).toEqual([false, false]);
});

test("không có WebGL: báo rõ, có link về shop, không khóa header", async () => {
  webGL(false);
  await show();
  failed();
  expect(isInert()).toEqual([false, false]);
});

test("mất WebGL giữa chừng thì hiện cùng lời báo", async () => {
  webGL(true);
  await show();
  await act(async () => game.lose());
  failed();
  expect(isInert()).toEqual([false, false]);
});

test("lỗi trong phần 3D hiện lời báo, không làm hỏng trang", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  webGL(true);
  game.crash = true;
  await show();
  failed();
  expect(isInert()).toEqual([false, false]);
});

test("rời phòng của bạn bè rồi vào phố thì đứng ở quảng trường", async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  const { default: RoomGame } = await import("@/components/town/room-game");
  const room = {
    name: null,
    look: { character: "fox", outfit: "sun" },
    layout: { paint: null, floor: [], wall: [] },
    shown: { books: [], things: [] },
  } as const;
  await act(async () =>
    root.render(
      createElement(RoomGame, { room: room as any, onLost: () => {} }),
    ),
  );
  expect(useTown.getState().scene).toEqual({ kind: "home" });
  await act(async () => root.render(null));
  expect(useTown.getState().scene).toEqual({ kind: "street" });
  expect(useTown.getState().at).toEqual(TOWN.spawn);
  vi.unstubAllGlobals();
});

test("lưu sản phẩm hoặc banner thì làm mới cả /town", () => {
  revalidateCatalog();
  expect(revalidatePath).toHaveBeenCalledWith("/town");
  revalidatePath.mockClear();
  revalidateBanners();
  expect(revalidatePath).toHaveBeenCalledWith("/town");
});
