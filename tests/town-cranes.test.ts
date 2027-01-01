import { expect, test } from "vitest";
import { CRANE_SPOTS, CRANES_A_DAY, dailyCranes } from "@/lib/town/cranes";
import { vnDay } from "@/lib/town/day";
import { REACH, streetSpots } from "@/lib/town/interactions";
import { TOWN } from "@/lib/town/map";
import { move, RADIUS } from "@/lib/town/movement";
import { questAccepts, questItem } from "@/lib/town/quest";
import type { Vec2 } from "@/lib/town/shelves";
import { assignShops } from "@/lib/town/shops";
import { cat, inside, many, product } from "./helpers/town";

const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const days = Array.from({ length: 400 }, (_, i) =>
  vnDay(new Date(Date.UTC(2027, 0, 1 + i))),
);

test("ngày tính theo giờ Việt Nam", () => {
  expect(vnDay(new Date("2027-01-01T16:59:59Z"))).toBe("2027-01-01");
  expect(vnDay(new Date("2027-01-01T17:00:00Z"))).toBe("2027-01-02");
});

test("40 chỗ khác nhau, trong phố, không nằm trong vật cản", () => {
  expect(CRANE_SPOTS).toHaveLength(40);
  for (const at of CRANE_SPOTS) {
    expect(inside(TOWN.bounds, at)).toBe(true);
    for (const box of TOWN.boxes) expect(inside(box, at)).toBe(false);
    const others = CRANE_SPOTS.filter((other) => other !== at);
    expect(Math.min(...others.map((o) => distance(o, at)))).toBeGreaterThan(1);
  }
});

test("từ quảng trường đi bộ tới được mọi chỗ", () => {
  const seen = new Map<string, Vec2>([["0,3", { x: 0, z: 3 }]]);
  const open = [{ x: 0, z: 3 }];
  while (open.length) {
    const from = open.pop()!;
    for (const [x, z] of [
      [0.5, 0],
      [-0.5, 0],
      [0, 0.5],
      [0, -0.5],
    ]) {
      const to = { x: from.x + x, z: from.z + z };
      const key = `${to.x},${to.z}`;
      if (seen.has(key)) continue;
      // A wall lets the visitor go only a part of the way.
      if (distance(move(from, { x, z }, TOWN), to) > 0.01) continue;
      seen.set(key, to);
      open.push(to);
    }
  }
  const reached = Array.from(seen.values());
  for (const at of CRANE_SPOTS) {
    expect(reached.some((r) => distance(r, at) < RADIUS)).toBe(true);
  }
});

test("hạc không che lời nhắc của cửa tiệm, quầy hay kệ", () => {
  const slugs = Array.from({ length: 7 }, (_, i) => `c${i}`);
  const shops = assignShops(slugs.map(cat), [product(1, null)]);
  const banner = { title: "Tin", alt: "", href: "/" } as any;
  for (const { at } of streetSpots(shops, many(8), banner)) {
    for (const spot of CRANE_SPOTS) {
      expect(distance(at, spot)).toBeGreaterThan(REACH);
    }
  }
});

test("mỗi ngày 5 chỗ khác nhau, cùng ngày thì cùng chỗ, chỗ nào cũng có lúc dùng", () => {
  const used = new Set<number>();
  for (const day of days) {
    const spots = dailyCranes(day);
    expect(new Set(spots).size).toBe(CRANES_A_DAY);
    expect(dailyCranes(day)).toEqual(spots);
    spots.forEach((spot) => used.add(spot));
  }
  expect(used.size).toBe(CRANE_SPOTS.length);
  expect(dailyCranes("2027-01-01")).not.toEqual(dailyCranes("2027-01-02"));
});

const soldOut = (id: number) =>
  product(id, "sach", {
    variants: [{ ...product(id).variants[0], stock: 0 }],
  });

test("món của nhiệm vụ luôn còn hàng và đổi theo ngày", () => {
  const products = [...many(20), ...[21, 22, 23].map(soldOut)];
  const picked = new Set(days.map((day) => questItem(products, day)!.id));
  expect(picked.size).toBeGreaterThan(10);
  expect(Math.max(...Array.from(picked))).toBeLessThanOrEqual(20);
  expect(questItem([soldOut(1)], days[0])).toBeNull();
  expect(questItem([], days[0])).toBeNull();
});

test("món khác hết hàng thì món của nhiệm vụ không đổi", () => {
  const products = many(20);
  const wanted = questItem(products, days[0])!;
  const later = products.map(({ id }) =>
    id === wanted.id ? product(id) : soldOut(id),
  );
  expect(questItem(later, days[0])!.id).toBe(wanted.id);
});

test("server nhận đúng món, cả khi món đó vừa hết hàng; món bất kỳ thì không", () => {
  const products = many(60);
  const wanted = questItem(products, days[0])!;
  expect(questAccepts(products, days[0], wanted.slug)).toBe(true);
  const gone = products.map((p) => (p.id === wanted.id ? soldOut(p.id) : p));
  expect(questAccepts(gone, days[0], wanted.slug)).toBe(true);
  const accepted = products.filter((p) =>
    questAccepts(products, days[0], p.slug),
  );
  expect(accepted.length).toBeLessThanOrEqual(4);
  expect(questAccepts(products, days[0], "khong-co")).toBe(false);
});
