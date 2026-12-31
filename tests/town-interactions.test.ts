import { expect, test } from "vitest";
import { pictureUrl } from "@/components/town/scene/use-picture";
import { formatPrice } from "@/lib/format-price";
import {
  nearest,
  prompt,
  REACH,
  streetSpots,
  type Interaction,
  type Spot,
} from "@/lib/town/interactions";
import { TOWN } from "@/lib/town/map";
import { crosses } from "@/lib/town/movement";
import { assignShops } from "@/lib/town/shops";
import { cat, many, product } from "./helpers/town";

const spot = (x: number, room: number): Spot => ({
  at: { x, z: 0 },
  interaction: { kind: "room", room },
});

test("lấy vật gần nhất trong tầm; ngoài tầm thì không có", () => {
  const spots = [spot(0, 1), spot(2, 2)];
  expect(nearest({ x: 0.9, z: 0 }, spots)).toMatchObject({ room: 1 });
  expect(nearest({ x: 1.1, z: 0 }, spots)).toMatchObject({ room: 2 });
  expect(nearest({ x: 0, z: REACH + 0.01 }, [spot(0, 1)])).toBeNull();
});

test("hai vật cách đều thì luôn chọn vật đứng trước, không nhấp nháy", () => {
  expect(nearest({ x: 1, z: 0 }, [spot(0, 1), spot(2, 2)])).toMatchObject({
    room: 1,
  });
});

const book = { slug: "a", title: "Hai Số Phận", price: 179000 };
const cases: [Interaction, string][] = [
  [{ kind: "shop", shopKey: "sach", name: "Sách" }, "Vào tiệm Sách"],
  [{ kind: "shop", shopKey: ":general", name: "Tiệm tạp hóa" }, "Vào Tiệm tạp hóa"],
  [{ kind: "product", ...book, soldOut: false }, `Hai Số Phận, ${formatPrice(179000)}`],
  [{ kind: "product", ...book, soldOut: true }, "Hai Số Phận, hết hàng"],
  [{ kind: "exit", room: 0 }, "Ra phố"],
  [{ kind: "exit", room: 1 }, "Về phòng trước"],
  [{ kind: "room", room: 1 }, "Sang phòng sau"],
  [{ kind: "counter" }, "Xem giỏ hàng"],
  [{ kind: "keeper" }, "Hỏi chủ tiệm"],
  [{ kind: "house" }, "Nhà của bạn, sắp mở"],
  [{ kind: "banner", href: "/", title: "Tựu trường" }, "Tựu trường"],
];
test.each(cases)("lời nhắc của %o", (interaction, text) => {
  expect(prompt(interaction)).toBe(text);
});

test("phố có chỗ cho tiệm đang mở, quầy, nhà và tối đa 8 món mới", () => {
  const shops = assignShops([cat("sach")], [product(1)]);
  const spots = streetSpots(shops, many(12), null);
  const kinds = spots.map(({ interaction }) => interaction.kind);
  expect(kinds.filter((kind) => kind === "shop")).toHaveLength(1);
  expect(kinds.filter((kind) => kind === "product")).toHaveLength(8);
  expect(kinds).toContain("counter");
  expect(kinds).toContain("house");
  expect(kinds).not.toContain("banner");
  expect(spots.find((s) => s.interaction.kind === "shop")!.at).toEqual(
    TOWN.plots[0].door,
  );
});

test("banner ảnh không có tiêu đề vẫn có lời nhắc", () => {
  const banner = { title: null, alt: "", href: "/categories/sach" } as any;
  const found = streetSpots([], [], banner).find(
    ({ interaction }) => interaction.kind === "banner",
  )!;
  expect(prompt(found.interaction)).toBe("Xem tin của shop");
});

test("ảnh dùng /_next/image cỡ 256 của chính web", () => {
  expect(pictureUrl("https://utfs.io/f/a b.jpg?x=1&y=2")).toBe(
    "/_next/image?url=https%3A%2F%2Futfs.io%2Ff%2Fa%20b.jpg%3Fx%3D1%26y%3D2&w=256&q=75",
  );
});

test("nhà nằm giữa camera và nhân vật thì nhận ra", () => {
  const box = { minX: -1, maxX: 1, minZ: -1, maxZ: 1 };
  expect(crosses({ x: 0, z: 5 }, { x: 0, z: -5 }, box)).toBe(true);
  expect(crosses({ x: 0, z: 5 }, { x: 0, z: 2 }, box)).toBe(false);
  expect(crosses({ x: 3, z: 5 }, { x: 3, z: -5 }, box)).toBe(false);
  expect(crosses({ x: -3, z: 0 }, { x: 3, z: 1.5 }, box)).toBe(true);
});
