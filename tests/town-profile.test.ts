import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from "vitest";
import { eq } from "drizzle-orm";
import { dailyCranes } from "@/lib/town/cranes";
import { DECORATIONS } from "@/lib/town/decorations";
import { EMPTY_LAYOUT, firstPlace } from "@/lib/town/home";
import { questItem } from "@/lib/town/quest";
import {
  category,
  orderProduct,
  orders,
  Product,
  productVariants,
  townProfiles,
  users,
  variantsImages,
  variantsTags,
} from "@/server/schema";
import * as town from "@/server/town/profile";
import { listProducts } from "@/server/catalog/queries";
import { createTestDb } from "./helpers/db";

const auth = vi.hoisted(() => vi.fn());
const holder = vi.hoisted(() => ({ deps: {} as any }));
vi.mock("@/server/auth", () => ({ auth }));
vi.mock("@/server/town/deps", () => ({
  get townDeps() {
    return holder.deps;
  },
}));

let t: Awaited<ReturnType<typeof createTestDb>>;
let now = new Date();
const TODAY = "2027-01-02";
const spots = dailyCranes(TODAY);
const LOOK = "fox:rose";
const deps = (): town.TownDeps => ({ db: t.db, tx: t.tx, now: () => now });
const enter = (userId = "u1", guest: any = null) =>
  town.enterTown(deps(), userId, { guest, look: LOOK });
const me = async (userId = "u1") => (await town.readTown(deps(), userId))!;
const give = (cranes: number) =>
  t.db
    .update(townProfiles)
    .set({ cranes })
    .where(eq(townProfiles.userId, "u1"));

beforeAll(async () => {
  t = await createTestDb();
  await t.db.insert(category).values([
    { id: 1, name: "Sách", slug: "sach", color: "sky" },
    { id: 2, name: "Bút", slug: "but-viet", color: "pink" },
  ]);
  const ids = Array.from({ length: 12 }, (_, i) => i + 1);
  await t.db.insert(Product).values(
    ids.map((id) => ({
      id,
      slug: `p${id}`,
      title: `Món ${id}`,
      description: "",
      price: 20000,
      categoryId: id > 10 ? 2 : 1,
    })),
  );
  await t.db.insert(productVariants).values(
    ids.map((id) => ({
      id,
      productId: id,
      productType: "A",
      color: "#000000",
      stock: 5,
    })),
  );
  await t.db.insert(variantsImages).values(
    ids.map((id) => ({
      variantId: id,
      url: `https://utfs.io/f/${id}.jpg`,
      name: "a",
      size: 1,
      order: 0,
    })),
  );
});
afterAll(() => t.close());
beforeEach(async () => {
  now = new Date("2027-01-02T03:00:00Z");
  holder.deps = deps();
  await t.db.delete(orders);
  await t.db.delete(users);
  await t.db.insert(users).values([
    { id: "u1", email: "u1@example.com" },
    { id: "u2", email: "u2@example.com" },
  ]);
});

describe("hồ sơ và hạc", () => {
  test("lần đầu được tặng 10 hạc, lần sau không tặng nữa", async () => {
    await Promise.all([enter(), enter()]);
    expect(await me()).toMatchObject({
      day: TODAY,
      cranes: 10,
      spots: [],
      questDone: false,
      owned: [],
      layout: EMPTY_LAYOUT,
      look: { character: "fox", outfit: "rose" },
      share: { code: null, showName: false, showBought: false },
    });
    expect(await town.readTown(deps(), "u2")).toBeNull();
  });

  test("một con hạc chỉ tính một lần, kể cả hai yêu cầu cùng lúc", async () => {
    await enter();
    const pick = () =>
      town.collectCrane(deps(), "u1", { day: TODAY, spot: spots[0] });
    expect(await Promise.all([pick(), pick(), pick()])).toEqual([
      null,
      null,
      null,
    ]);
    expect(await me()).toMatchObject({ cranes: 11, spots: [spots[0]] });
    await town.collectCrane(deps(), "u1", { day: TODAY, spot: spots[1] });
    expect((await me()).cranes).toBe(12);
    expect(await town.readTown(deps(), "u2")).toBeNull();
  });

  test("chỗ không có hạc và ngày khác bị từ chối, không cộng gì", async () => {
    await enter();
    const wrong = Array.from({ length: 40 }, (_, i) => i).find(
      (i) => !spots.includes(i),
    )!;
    expect(
      await town.collectCrane(deps(), "u1", { day: TODAY, spot: wrong }),
    ).toMatchObject({
      error: expect.stringContaining("không có hạc"),
    });
    const old = "2027-01-01";
    expect(
      await town.collectCrane(deps(), "u1", {
        day: old,
        spot: dailyCranes(old)[0],
      }),
    ).toMatchObject({ error: expect.stringContaining("ngày mới") });
    expect((await me()).cranes).toBe(10);
  });

  test("sang ngày mới theo giờ Việt Nam thì có hạc mới, số hạc cũ giữ nguyên", async () => {
    await enter();
    await town.collectCrane(deps(), "u1", { day: TODAY, spot: spots[0] });
    now = new Date("2027-01-02T17:00:00Z");
    expect(await me()).toMatchObject({
      day: "2027-01-03",
      cranes: 11,
      spots: [],
    });
  });

  test("nhiệm vụ: đúng món mới được 3 hạc, mỗi ngày một lần", async () => {
    await enter();
    const products = await listProducts(t.db);
    const wanted = questItem(products, TODAY)!.slug;
    const finish = (slug: string) =>
      town.finishQuest(deps(), "u1", { day: TODAY, slug });
    expect(await finish("khong-co")).toMatchObject({
      error: expect.any(String),
    });
    expect((await me()).cranes).toBe(10);
    await Promise.all([finish(wanted), finish(wanted)]);
    expect(await finish(wanted)).toBeNull();
    expect(await me()).toMatchObject({ cranes: 13, questDone: true });
  });

  test("việc khách làm trước khi đăng nhập được kiểm tra lại rồi cộng một lần", async () => {
    const found = questItem(await listProducts(t.db), TODAY)!.slug;
    const guest = {
      day: TODAY,
      spots: [spots[0], spots[1], 39, 38, 37, 36, 35, 34],
      found,
    };
    const real = guest.spots.filter((spot) => spots.includes(spot)).length;
    await enter("u1", guest);
    await enter("u1", guest);
    expect(await me()).toMatchObject({
      cranes: 10 + real + 3,
      questDone: true,
    });

    await enter("u2", {
      day: "2027-01-01",
      spots: dailyCranes("2027-01-01"),
      found,
    });
    expect(await me("u2")).toMatchObject({
      cranes: 10,
      spots: [],
      questDone: false,
    });
  });
});

describe("đồ trang trí và phòng", () => {
  test("đổi hạc lấy đồ; không đủ hạc thì không mất gì; mua hai lần chỉ trả một lần", async () => {
    await enter();
    const buy = (id: string) => town.buyDecoration(deps(), "u1", id);
    expect(await buy("telescope")).toEqual({
      error: "Bạn chưa đủ hạc cho món này.",
    });
    expect(await me()).toMatchObject({ cranes: 10, owned: [] });
    await Promise.all([buy("cactus"), buy("cactus")]);
    expect(await me()).toMatchObject({ cranes: 5, owned: ["cactus"] });
    expect(await buy("khong-co")).toMatchObject({ error: expect.any(String) });
  });

  test("hai món cùng lúc mà chỉ đủ hạc cho một món thì chỉ có một món", async () => {
    await enter();
    const results = await Promise.all(
      ["cactus", "fish-bowl"].map((id) => town.buyDecoration(deps(), "u1", id)),
    );
    expect(results.filter((r) => r === null)).toHaveLength(1);
    const { cranes, owned } = await me();
    expect(owned).toHaveLength(1);
    expect(cranes).toBe(10 - DECORATIONS.find((d) => d.id === owned[0])!.price);
  });

  test("phòng chỉ giữ món của mình, và không đổi phòng của người khác", async () => {
    await enter();
    await enter("u2");
    await give(100);
    await town.buyDecoration(deps(), "u1", "cactus");
    const layout = firstPlace(firstPlace(EMPTY_LAYOUT, "cactus")!, "owl")!;
    await town.saveRoom(deps(), "u1", layout);
    const saved = (await me()).layout;
    expect(saved.floor.map(({ id }) => id)).toEqual(["cactus"]);
    expect((await me("u2")).layout).toEqual(EMPTY_LAYOUT);
  });

  test("ẩn món đã mua không ghi đè cách xếp phòng, và ngược lại", async () => {
    await enter();
    await give(100);
    await town.buyDecoration(deps(), "u1", "cactus");
    // Two devices: each one knows only its own change.
    await town.saveRoom(deps(), "u1", firstPlace(EMPTY_LAYOUT, "cactus")!);
    await town.hideBought(deps(), "u1", [7, 7, 9]);
    expect((await me()).layout).toMatchObject({
      floor: [{ id: "cactus" }],
      hidden: [7, 9],
    });
    await town.saveRoom(deps(), "u1", EMPTY_LAYOUT);
    expect((await me()).layout).toEqual({ ...EMPTY_LAYOUT, hidden: [7, 9] });
  });
});

describe("hàng đã mua", () => {
  let id = 100;
  const order = async (
    userId: string,
    status: string,
    products: number[],
    day: number,
  ) => {
    const orderId = id++;
    await t.db.insert(orders).values({
      id: orderId,
      userId,
      status,
      total: 1,
      created: new Date(Date.UTC(2026, 11, day)),
    });
    await t.db.insert(orderProduct).values(
      products.map((productId) => ({
        orderId,
        productId,
        productVariantId: productId,
        quantity: 1,
        title: productId === 2 ? "Tên lúc mua" : null,
      })),
    );
    return orderId;
  };

  test("chỉ đơn đã trả tiền, mới nhất trước, mỗi món một lần", async () => {
    await enter();
    await order("u1", "completed", [1, 2], 1);
    await order("u1", "paid", [11, 1], 5);
    await order("u1", "awaiting_payment", [3], 6);
    await order("u1", "cancelled", [4], 7);
    await order("u2", "paid", [5], 8);
    expect((await me()).bought).toEqual([
      {
        productId: 11,
        title: "Món 11",
        image: "https://utfs.io/f/11.jpg",
        look: { kind: "ballpoint", motif: null, colors: ["#000000"] },
      },
      {
        productId: 1,
        title: "Món 1",
        image: "https://utfs.io/f/1.jpg",
        look: { kind: "book", motif: null, colors: ["#000000"] },
      },
      {
        productId: 2,
        title: "Tên lúc mua",
        image: "https://utfs.io/f/2.jpg",
        look: { kind: "book", motif: null, colors: ["#000000"] },
      },
    ]);
  });

  test("màu là của loại đã mua, không phải của loại khác cùng món", async () => {
    await enter();
    await t.db.insert(productVariants).values({
      id: 101,
      productId: 1,
      productType: "B",
      color: "#ff0000",
    });
    await order("u1", "paid", [1], 1);
    const newer = await order("u1", "paid", [1], 5);
    await t.db
      .update(orderProduct)
      .set({ productVariantId: 101 })
      .where(eq(orderProduct.orderId, newer));
    expect((await me()).bought.map(({ look }) => look.colors)).toEqual([
      ["#ff0000"],
    ]);
  });

  test("nhãn giúp nhận ra món có tên không rõ", async () => {
    await enter();
    await t.db.insert(variantsTags).values({ tag: "Kéo", variantId: 12 });
    await order("u1", "paid", [12], 1);
    expect((await me()).bought[0].look.kind).toBe("scissors");
  });

  test("đơn bị hủy thì món biến mất khỏi phòng", async () => {
    await enter();
    const orderId = await order("u1", "paid", [1], 1);
    expect((await me()).bought).toHaveLength(1);
    await t.db
      .update(orders)
      .set({ status: "cancelled" })
      .where(eq(orders.id, orderId));
    expect((await me()).bought).toEqual([]);
  });
});

describe("action", () => {
  const actions = async () => ({
    ...(await import("@/server/actions/town")),
    ...(await import("@/server/actions/enter-town")),
  });
  test("khách chưa đăng nhập: vào phố được, không có dữ liệu; các việc khác bị từ chối", async () => {
    auth.mockResolvedValue(null);
    const { enterTown, collectCrane, buyDecoration } = await actions();
    expect((await enterTown({ guest: null, look: LOOK }))?.data).toEqual({
      me: null,
    });
    expect(
      (await collectCrane({ day: TODAY, spot: spots[0] }))?.serverError,
    ).toBe("Bạn cần đăng nhập");
    expect((await buyDecoration({ id: "cactus" }))?.serverError).toBe(
      "Bạn cần đăng nhập",
    );
  });

  test("trả lại trạng thái mới; dữ liệu lạ bị từ chối", async () => {
    auth.mockResolvedValue({ user: { id: "u1", role: "user" } });
    const { enterTown, collectCrane, saveLook } = await actions();
    expect((await enterTown({ guest: null, look: LOOK }))?.data).toMatchObject({
      me: { cranes: 10 },
    });
    expect(
      (await collectCrane({ day: TODAY, spot: spots[0] }))?.data,
    ).toMatchObject({ me: { cranes: 11 } });
    expect(
      (await collectCrane({ day: "x", spot: 1000 }))?.validationErrors,
    ).toBeDefined();
    expect((await saveLook({ look: "<b>" }))?.validationErrors).toBeDefined();
    await saveLook({ look: "bear:sun" });
    expect((await me()).look).toEqual({ character: "bear", outfit: "sun" });
  });

  test("database lỗi: báo chưa lưu được, không lộ chi tiết", async () => {
    auth.mockResolvedValue({ user: { id: "u1", role: "user" } });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    holder.deps = {
      ...deps(),
      tx: () => Promise.reject(new Error("postgresql://user:secret@host")),
    };
    const { collectCrane } = await actions();
    const answer = await collectCrane({ day: TODAY, spot: spots[0] });
    expect(answer?.serverError).toBe("Chưa lưu được. Bạn thử lại nhé.");
    expect(JSON.stringify([answer, log.mock.calls])).not.toContain("secret");
    log.mockRestore();
  });
});
