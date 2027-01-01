// @vitest-environment jsdom
import { createElement, type ReactElement } from "react";
import { act } from "react-dom/test-utils";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { useEdit } from "@/components/town/edit";
import {
  acceptQuest,
  buy,
  checkDay,
  cranesOf,
  enter,
  foundIt,
  hasHome,
  pick,
  questDone,
  spotsOf,
  useMe,
} from "@/components/town/me";
import { useTown } from "@/components/town/store";
import BoughtPanel from "@/components/town/ui/bought-panel";
import Decorate from "@/components/town/ui/decorate";
import DecorationShop from "@/components/town/ui/decoration-shop";
import ProductPanel from "@/components/town/ui/product-panel";
import RewardPanel from "@/components/town/ui/reward-panel";
import SharePanel from "@/components/town/ui/share-panel";
import { openMine } from "@/components/town/use-act";
import { dailyCranes } from "@/lib/town/cranes";
import { EMPTY_LAYOUT, firstPlace } from "@/lib/town/home";
import type { TownMe } from "@/lib/town/me";
import { product } from "./helpers/town";

const server = vi.hoisted(() => ({
  enterTown: vi.fn(),
  collectCrane: vi.fn(),
  finishQuest: vi.fn(),
  buyDecoration: vi.fn(),
  saveRoom: vi.fn(),
  saveLook: vi.fn(async () => ({})),
  shareRoom: vi.fn(),
  claimReward: vi.fn(),
  hideBought: vi.fn(),
}));
vi.mock("@/server/actions/enter-town", () => server);
vi.mock("@/server/actions/town", () => server);
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/components/town/ui/thumbnails", () => ({
  useThumbnails: () => ({}),
}));
const toast = vi.hoisted(() =>
  Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
);
vi.mock("sonner", () => ({ toast }));

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const TODAY = "2027-01-02";
const spots = dailyCranes(TODAY);
const account = (extra: Partial<TownMe> = {}): TownMe => ({
  day: TODAY,
  cranes: 10,
  spots: [],
  questDone: false,
  owned: [],
  layout: EMPTY_LAYOUT,
  look: null,
  bought: [],
  rewards: [],
  share: { code: null, showName: false, showBought: false },
  ...extra,
});
const says = (me: TownMe | null) => async () => ({ data: { me } });
const saved = () => JSON.parse(localStorage.getItem("town-day") ?? "null");

let root: Root;
let host: HTMLElement;
const show = (element: ReactElement) => act(async () => root.render(element));
const button = (text: string) =>
  Array.from(document.querySelectorAll<HTMLElement>("button")).find(
    (b) =>
      b.textContent!.trim() === text || b.getAttribute("aria-label") === text,
  )!;
const press = (element: HTMLElement) => act(async () => element.click());
const key = (code: string) =>
  act(async () => {
    window.dispatchEvent(new KeyboardEvent("keydown", { code, key: code }));
  });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-02T03:00:00Z") });
  vi.clearAllMocks();
  window.matchMedia = vi.fn(() => ({ matches: true })) as any;
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({})),
  );
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  localStorage.clear();
  useMe.setState({
    me: undefined,
    busy: false,
    local: { day: TODAY, spots: [], found: null, accepted: false },
  });
  useTown.setState({ scene: { kind: "home" }, panel: null });
  useEdit.setState({ layout: null, selected: null });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("khách chưa đăng nhập", () => {
  beforeEach(async () => {
    server.enterTown.mockImplementation(says(null));
    await enter();
  });

  test("hạc giữ trong trình duyệt; chỉ con đầu tiên có lời nhắc đăng nhập", async () => {
    await pick(spots[0]);
    await pick(spots[0]);
    await pick(spots[1]);
    expect(cranesOf(useMe.getState())).toBe(2);
    expect(saved()).toMatchObject({ day: TODAY, spots: spots.slice(0, 2) });
    expect(server.collectCrane).not.toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledTimes(2);
    expect(toast.success.mock.calls[0][1]?.description).toContain("Đăng nhập");
    expect(toast.success.mock.calls[1][1]).toBeUndefined();
  });

  test("nhiệm vụ cho 3 hạc một lần; tải lại trang vẫn còn; hôm sau thì hết", async () => {
    await foundIt("p1");
    await foundIt("p1");
    expect(cranesOf(useMe.getState())).toBe(3);
    await enter();
    expect(questDone(useMe.getState())).toBe(true);
    vi.setSystemTime(new Date("2027-01-02T17:01:00Z"));
    checkDay();
    expect(cranesOf(useMe.getState())).toBe(0);
    expect(useMe.getState().local.day).toBe("2027-01-03");
  });

  test("dữ liệu hỏng trong trình duyệt không làm hỏng phố", async () => {
    for (const bad of ["{", "3", '{"day":"2027-01-02","spots":5,"found":7}']) {
      localStorage.setItem("town-day", bad);
      await enter();
      expect(cranesOf(useMe.getState())).toBe(0);
    }
  });

  test("bấm Trang trí thì thấy lời mời đăng nhập", () => {
    openMine({ kind: "decorate" });
    expect(useTown.getState().panel).toEqual({ kind: "sign-in" });
    expect(hasHome()).toBe(false);
  });
});

describe("khách đã đăng nhập", () => {
  test("đăng nhập trong ngày: gửi việc đã làm, rồi dùng số của server", async () => {
    server.enterTown.mockImplementation(says(null));
    await enter();
    await pick(spots[0]);
    server.enterTown.mockImplementation(
      says(account({ cranes: 11, spots: [spots[0]] })),
    );
    await enter();
    expect(server.enterTown.mock.lastCall![0]).toMatchObject({
      guest: { day: TODAY, spots: [spots[0]], found: null },
    });
    expect(cranesOf(useMe.getState())).toBe(11);
    expect(saved().spots).toEqual([]);
    expect(hasHome()).toBe(true);
  });

  test("con hạc nhặt trong lúc chờ server vẫn được gửi", async () => {
    let answer!: (value: unknown) => void;
    server.enterTown.mockImplementation(
      () => new Promise((done) => (answer = done)),
    );
    server.collectCrane.mockImplementation(
      says(account({ cranes: 11, spots: [spots[2]] })),
    );
    const entering = enter();
    await pick(spots[2]);
    answer({ data: { me: account() } });
    await entering;
    expect(server.collectCrane).toHaveBeenCalledWith({
      day: TODAY,
      spot: spots[2],
    });
    expect(cranesOf(useMe.getState())).toBe(11);
  });

  test("mất mạng khi nhặt: báo chưa lưu, hạc vẫn ở chỗ cũ, thử lại được", async () => {
    useMe.setState({ me: account() });
    server.collectCrane.mockRejectedValueOnce(new Error("offline"));
    await pick(spots[0]);
    expect(toast.error).toHaveBeenCalledWith(
      expect.stringContaining("Chưa lưu được"),
    );
    expect(toast.success).not.toHaveBeenCalled();
    expect(spotsOf(useMe.getState())).toEqual([]);
    server.collectCrane.mockImplementation(
      says(account({ cranes: 11, spots: [spots[0]] })),
    );
    await pick(spots[0]);
    expect(cranesOf(useMe.getState())).toBe(11);
  });

  test("lời từ chối của server được hiện nguyên văn", async () => {
    useMe.setState({ me: account() });
    server.buyDecoration.mockResolvedValue({
      data: { error: "Bạn chưa đủ hạc cho món này." },
    });
    await buy("telescope");
    expect(toast.error).toHaveBeenCalledWith("Bạn chưa đủ hạc cho món này.");
    expect(useMe.getState().me!.cranes).toBe(10);
  });
});

describe("qua nửa đêm khi phố đang mở", () => {
  const NEXT = "2027-01-03";
  const midnight = () => vi.setSystemTime(new Date("2027-01-02T17:00:30Z"));

  test("khách chưa đăng nhập: hạc cũ không được tính, có lời báo ngày mới", async () => {
    server.enterTown.mockImplementation(says(null));
    await enter();
    midnight();
    await pick(spots[0]);
    expect(spotsOf(useMe.getState())).toEqual([]);
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledWith(expect.stringContaining("ngày mới"));
    midnight();
  });

  test("món của hôm qua không làm xong nhiệm vụ hôm nay", async () => {
    server.enterTown.mockImplementation(says(null));
    await enter();
    midnight();
    expect(await foundIt("p1")).toBe(false);
    expect(questDone(useMe.getState())).toBe(false);
  });

  test("mất mạng đúng lúc sang ngày: lần sau vẫn thử lại tới khi có ngày mới", async () => {
    server.enterTown.mockImplementation(says(account()));
    await enter();
    midnight();
    server.enterTown.mockRejectedValue(new Error("offline"));
    checkDay();
    await act(async () => {});
    expect(useMe.getState().me!.day).toBe(TODAY);
    server.enterTown.mockImplementation(says(account({ day: NEXT })));
    checkDay();
    await act(async () => {});
    expect(useMe.getState().me!.day).toBe(NEXT);
  });

  test("server báo sang ngày mới thì phố tự tải ngày mới", async () => {
    useMe.setState({ me: account() });
    server.collectCrane.mockResolvedValue({
      data: { error: "Sang ngày mới rồi.", stale: true },
    });
    server.enterTown.mockImplementation(says(account({ day: NEXT })));
    await pick(spots[0]);
    await act(async () => {});
    expect(useMe.getState().me!.day).toBe(NEXT);
  });
});

test("nút Đây rồi chỉ có khi khách đang tìm đúng món đó", async () => {
  useMe.setState({ me: null });
  await show(createElement(ProductPanel, { product: product(1) }));
  expect(document.body.textContent).not.toContain("Đây rồi");
  useTown.setState({ panel: { kind: "product", slug: "p1" } });
  acceptQuest();
  await show(
    createElement(ProductPanel, { product: product(1), wanted: true }),
  );
  await press(button("Đây rồi! +3 hạc"));
  expect(questDone(useMe.getState())).toBe(true);
  expect(useTown.getState().panel).toBeNull();
});

test("tiệm đổi hạc: đủ hạc thì có nút, thiếu thì nói còn thiếu bao nhiêu", async () => {
  useMe.setState({ me: account({ cranes: 10, owned: ["cactus"] }) });
  server.buyDecoration.mockImplementation(
    says(account({ cranes: 2, owned: ["cactus", "sunflower"] })),
  );
  await show(createElement(DecorationShop));
  expect(document.body.textContent).toContain("1/7 món");
  expect(document.body.textContent).toContain("30 hạc, còn thiếu 20");
  expect(button("Đổi 5 hạc lấy Xương rồng")).toBeUndefined();
  await press(button("Đổi 8 hạc lấy Chậu hướng dương"));
  expect(server.buyDecoration).toHaveBeenCalledWith({ id: "sunflower" });
  expect(document.body.textContent).toContain("Bạn có 2 hạc");
});

describe("trang trí phòng", () => {
  const owned = ["cactus", "leaf-picture", "pink-walls"];
  const start = async (layout = EMPTY_LAYOUT) => {
    useMe.setState({ me: account({ owned, layout }) });
    useTown.setState({ panel: { kind: "decorate" } });
    await show(createElement(Decorate));
  };
  const cactus = () =>
    useEdit.getState().layout!.floor.find(({ id }) => id === "cactus");
  const card = (name: string) =>
    Array.from(
      document.querySelectorAll<HTMLElement>("button[aria-pressed]"),
    ).find((b) => b.textContent!.includes(name))!;

  test("chọn món trong kho thì món vào phòng; phím và nút đều dời được", async () => {
    await start();
    expect(card("Xương rồng").textContent).toContain("Trong kho");
    await press(card("Xương rồng"));
    expect(card("Xương rồng").textContent).toContain("Trong phòng");
    const { col, row } = cactus()!;
    await key("ArrowLeft");
    expect(cactus()).toMatchObject({ col: col - 1, row });
    await press(button("Vào trong"));
    expect(cactus()).toMatchObject({ col: col - 1, row: row - 1 });
    await key("KeyR");
    expect(cactus()!.turn).toBe(1);
    button("Cất đi").focus();
    await press(button("Cất đi"));
    expect(cactus()).toBeUndefined();
    expect(document.activeElement!.id).toBe("decorate-title");
    await press(card("Xương rồng"));
    await key("Delete");
    expect(cactus()).toBeUndefined();
  });

  test("tranh chỉ có trái, phải; màu tường không có nút dời", async () => {
    await start();
    await press(card("Tranh lá"));
    expect(button("Sang trái")).toBeDefined();
    expect(button("Xoay")).toBeUndefined();
    await press(card("Tường hồng"));
    expect(useEdit.getState().layout!.paint).toBe("pink-walls");
    expect(button("Sang trái")).toBeUndefined();
  });

  test("lưu lỗi thì vẫn ở chế độ trang trí với món đã đặt; lưu được thì đóng", async () => {
    await start();
    await press(card("Xương rồng"));
    server.saveRoom.mockRejectedValueOnce(new Error("offline"));
    await press(button("Xong"));
    expect(toast.error).toHaveBeenCalled();
    expect(cactus()).toBeDefined();
    expect(useTown.getState().panel).toEqual({ kind: "decorate" });
    server.saveRoom.mockImplementation(async ({ layout }) => ({
      data: { me: account({ owned, layout }) },
    }));
    await press(button("Xong"));
    expect(useTown.getState().panel).toBeNull();
    expect(useMe.getState().me!.layout.floor).toHaveLength(1);
  });

  test("Bỏ thay đổi và Esc không lưu gì", async () => {
    const layout = firstPlace(EMPTY_LAYOUT, "cactus")!;
    await start(layout);
    await press(card("Xương rồng"));
    await key("ArrowLeft");
    await key("Escape");
    expect(server.saveRoom).not.toHaveBeenCalled();
    expect(useMe.getState().me!.layout).toEqual(layout);
    expect(useTown.getState().panel).toBeNull();
  });
});

test("ẩn một món đã mua", async () => {
  const bought = [1, 2].map((productId) => ({
    productId,
    title: `Món ${productId}`,
    image: null,
    look: { kind: "book" as const, motif: null, colors: ["#000000"] },
  }));
  useMe.setState({ me: account({ bought }) });
  server.hideBought.mockImplementation(says(account({ bought })));
  await show(createElement(BoughtPanel));
  await press(
    document.querySelectorAll<HTMLElement>("input[type=checkbox]")[1],
  );
  await press(button("Lưu"));
  expect(server.hideBought).toHaveBeenCalledWith({ hidden: [2] });
});

test("chia sẻ: mặc định riêng tư và không hiện tên, hàng đã mua", async () => {
  useMe.setState({ me: account() });
  const share = {
    code: "abcdefghijklmnop",
    showName: false,
    showBought: false,
  };
  server.shareRoom.mockImplementation(says(account({ share })));
  await show(createElement(SharePanel));
  expect(document.body.textContent).toContain("đang riêng tư");
  await press(button("Tạo link"));
  expect(server.shareRoom).toHaveBeenCalledWith({
    on: true,
    showName: false,
    showBought: false,
  });
  const link = document.querySelector<HTMLInputElement>("input[readonly]")!;
  expect(link.value).toMatch(/\/rooms\/abcdefghijklmnop$/);
  await press(button("Tắt chia sẻ"));
  expect(server.shareRoom.mock.lastCall![0].on).toBe(false);
});

test("đang có link thì đổi lựa chọn là lưu ngay; lưu lỗi thì trở lại như cũ", async () => {
  const share = { code: "abcdefghijklmnop", showName: false, showBought: true };
  useMe.setState({ me: account({ share }) });
  await show(createElement(SharePanel));
  const boxes = () =>
    document.querySelectorAll<HTMLInputElement>("input[type=checkbox]");
  server.shareRoom.mockRejectedValueOnce(new Error("offline"));
  await press(boxes()[1]);
  expect(boxes()[1].checked).toBe(true);
  server.shareRoom.mockImplementation(
    says(account({ share: { ...share, showBought: false } })),
  );
  await press(boxes()[1]);
  expect(server.shareRoom).toHaveBeenLastCalledWith({
    on: true,
    showName: false,
    showBought: false,
  });
  expect(boxes()[1].checked).toBe(false);
});

test("nút tự biến mất thì focus ở lại gần đó", async () => {
  useMe.setState({ me: account({ cranes: 5 }) });
  server.buyDecoration.mockImplementation(
    says(account({ cranes: 0, owned: ["cactus"] })),
  );
  await show(createElement(DecorationShop));
  const buyButton = button("Đổi 5 hạc lấy Xương rồng");
  buyButton.focus();
  await press(buyButton);
  await vi.waitFor(() => expect(document.activeElement!.tagName).toBe("LI"));
  expect(document.activeElement!.textContent).toContain("Xương rồng");
});

test("quà tặng: đủ điều kiện thì có nút nhận, nhận xong thấy mã và hạn dùng", async () => {
  const offer = { amount: 10000, minOrder: 100000, days: 14 };
  const collection = {
    ...offer,
    milestone: "collection" as const,
    state: "open" as const,
    code: null,
  };
  const trip = { ...offer, milestone: "first-trip" as const };
  const ready = { ...trip, state: "ready" as const, code: null };
  const code = {
    code: "HAC-ABCDEFGH",
    amount: 10000,
    minOrder: 100000,
    expiresAt: "2027-01-23T18:00:00.000Z",
  };
  useMe.setState({ me: account({ rewards: [ready, collection] }) });
  server.claimReward.mockImplementation(
    says(
      account({
        rewards: [{ ...trip, state: "got" as const, code }, collection],
      }),
    ),
  );
  await show(createElement(RewardPanel));
  expect(document.body.textContent).toContain("Có đủ 7 món của cùng một bộ");
  await press(button("Nhận mã"));
  expect(server.claimReward).toHaveBeenCalledWith({ milestone: "first-trip" });
  expect(document.body.textContent).toContain("HAC-ABCDEFGH");
  // The day of Vietnam, not of the server.
  expect(document.body.textContent).toContain("24/1/2027");
  expect(button("Nhận mã")).toBeUndefined();
});
