import { expect, test } from "vitest";
import { findProduct, layoutRooms } from "@/lib/town/shelves";
import { assignShops, GENERAL_KEY } from "@/lib/town/shops";
import { cat, inside, many, product } from "./helpers/town";

test("mỗi danh mục có hàng là một tiệm, đúng thứ tự và mặt tiền", () => {
  const shops = assignShops(
    [cat("sach"), cat("but-viet"), cat("do-choi")],
    [product(1, "sach"), product(2, "but-viet"), product(3, "do-choi")],
  );
  expect(shops.map((s) => [s.key, s.facade, s.plot])).toEqual([
    ["sach", "sach", 0],
    ["but-viet", "but-viet", 1],
    ["do-choi", "plain", 2],
  ]);
  expect(shops[0]).toMatchObject({ name: "Tên sach", href: "/categories/sach" });
});

test("danh mục chưa có hàng vẫn có tiệm, với một phòng kệ trống", () => {
  const [shop] = assignShops([cat("hoa-cu")], []);
  expect(shop).toMatchObject({ facade: "hoa-cu", plot: 0, products: [] });
  const rooms = layoutRooms(shop.products);
  expect(rooms).toHaveLength(1);
  expect(rooms[0]).toMatchObject({ slots: [], next: null });
});

test("khi hết chỗ, tiệm chưa có hàng nhường chỗ cho tiệm có hàng", () => {
  const slugs = Array.from({ length: 8 }, (_, i) => `c${i}`);
  // c0 is empty, c1 to c7 have a product.
  const shops = assignShops(
    slugs.map(cat),
    slugs.slice(1).map((slug, i) => product(i + 1, slug)),
  );
  expect(shops.map((shop) => shop.key)).toEqual(slugs.slice(1));
});

test("còn chỗ thì tiệm chưa có hàng vẫn mở, theo thứ tự của menu", () => {
  const slugs = Array.from({ length: 8 }, (_, i) => `c${i}`);
  // c2 and c5 are empty: one of them still gets the seventh place.
  const full = slugs.filter((slug) => slug !== "c2" && slug !== "c5");
  const shops = assignShops(
    slugs.map(cat),
    full.map((slug, i) => product(i + 1, slug)),
  );
  expect(shops.map((shop) => shop.key)).toEqual(
    slugs.filter((slug) => slug !== "c5"),
  );
  expect(shops.map((shop) => shop.plot)).toEqual([0, 1, 2, 3, 4, 5, 6]);
});

test("hàng không có danh mục vào Tiệm tạp hóa ở chỗ cuối", () => {
  expect(assignShops([], [product(1, null)])).toMatchObject([
    {
      key: GENERAL_KEY,
      name: "Tiệm tạp hóa",
      facade: "general",
      href: "/",
      plot: 7,
    },
  ]);
});

test("danh mục mà danh sách không có thì hàng vẫn vào Tiệm tạp hóa", () => {
  const shops = assignShops([cat("sach")], [product(1), product(2, "moi")]);
  expect(shops.map((s) => s.key)).toEqual(["sach", GENERAL_KEY]);
});

test("một danh mục có slug general không trùng với Tiệm tạp hóa", () => {
  const shops = assignShops(
    [cat("general")],
    [product(1, "general"), product(2, null)],
  );
  expect(new Set(shops.map((s) => s.key)).size).toBe(2);
});

test("9 danh mục: 7 tiệm riêng, 2 danh mục cuối vào Tiệm tạp hóa", () => {
  const slugs = Array.from({ length: 9 }, (_, i) => `c${i}`);
  const shops = assignShops(
    slugs.map(cat),
    slugs.map((slug, i) => product(i + 1, slug)),
  );
  expect(shops).toHaveLength(8);
  expect(shops[7].products.map((p) => p.id)).toEqual([8, 9]);
});

test("61 món thành hai phòng, chỉ phòng đầu có cửa sang phòng sau", () => {
  const rooms = layoutRooms(many(61));
  expect(rooms.map((r) => r.slots.length)).toEqual([60, 1]);
  expect(rooms.map((r) => r.index)).toEqual([0, 1]);
  expect(rooms[0].next).not.toBeNull();
  expect(rooms[1].next).toBeNull();
});

test("chỗ đứng của mọi món đều khác nhau, trong phòng và không nằm trong kệ", () => {
  const [room] = layoutRooms(many(60));
  const stands = room.slots.map(
    ({ stand }) => `${stand.x.toFixed(2)},${stand.z.toFixed(2)}`,
  );
  expect(new Set(stands).size).toBe(60);
  for (const { stand } of room.slots) {
    expect(inside(room.bounds, stand)).toBe(true);
    expect(room.boxes.some((box) => inside(box, stand))).toBe(false);
  }
});

test("mặt món hàng quay về phía chỗ đứng", () => {
  const [room] = layoutRooms(many(60));
  for (const { position, rotationY, stand } of room.slots) {
    const dx = stand.x - position[0];
    const dz = stand.z - position[2];
    expect(Math.sin(rotationY) * dx + Math.cos(rotationY) * dz).toBeGreaterThan(
      0.8,
    );
  }
});

test("tìm món ở phòng thứ hai; món không có thì null", () => {
  const shops = assignShops([cat("sach")], many(61));
  expect(findProduct(shops, "p61")).toMatchObject({
    shopKey: "sach",
    room: 1,
    slot: { product: { id: 61 } },
  });
  expect(findProduct(shops, "khong-co")).toBeNull();
});
