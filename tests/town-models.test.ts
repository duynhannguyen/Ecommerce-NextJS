import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { buildFacade, buildHouse } from "@/components/town/models/facades";
import {
  DECORATION_MODELS,
  WALL_PAPER,
} from "@/components/town/models/decorations";
import { homeFloor, homeWalls } from "@/components/town/models/home";
import { PaperModel } from "@/components/town/models/paper-model";
import {
  emptyPlots,
  ground,
  scenery,
  streetLights,
} from "@/components/town/models/places";
import { land, clouds } from "@/components/town/models/land";
import { PROPS } from "@/components/town/models/props";
import { TOWN_COLORS } from "@/lib/town/colors";
import { TOWN } from "@/lib/town/map";
import { DECORATIONS } from "@/lib/town/decorations";
import type { Facade } from "@/lib/town/shops";

test("gom các khối thành một geometry có màu ở đỉnh", () => {
  const geometry = new PaperModel()
    .box([1, 1, 1], "#ff0000", [0, 0, 0])
    .box([1, 1, 1], "#0000ff", [2, 0, 0])
    .build();
  const { count } = geometry.attributes.position;
  expect(geometry.attributes.normal.count).toBe(count);
  expect(geometry.index!.count / 3).toBe(2 * 44);
  const { color } = geometry.attributes;
  expect([color.getX(0), color.getZ(0)]).toEqual([1, 0]);
  expect([color.getX(count - 1), color.getZ(count - 1)]).toEqual([0, 1]);
});

test("nhóm lồng nhau dời và xoay các khối bên trong", () => {
  const geometry = new PaperModel()
    .group([10, 0, 0], [0, Math.PI / 2, 0], (inner) =>
      inner.box([1, 1, 1], "#ffffff", [0, 0, 5]),
    )
    .box([1, 1, 1], "#ffffff", [10, 0, 0])
    .build();
  geometry.computeBoundingBox();
  expect(geometry.boundingBox!.max.x).toBeCloseTo(15.5);
  expect(geometry.boundingBox!.min.x).toBeCloseTo(9.5);
});

const size = (geometry: ReturnType<PaperModel["build"]>) => {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  return { width: max.x - min.x, depth: max.z - min.z, floor: min.y };
};
const triangles = (...geometries: ReturnType<PaperModel["build"]>[]) =>
  geometries.reduce((sum, g) => sum + g.index!.count / 3, 0);

const FACADES: Facade[] = [
  "sach",
  "so-tay",
  "but-viet",
  "dung-cu-hoc-tap",
  "hoa-cu",
  "qua-tang",
  "plain",
  "general",
];
test.each(FACADES)("mặt tiền %s vừa mảnh đất, dưới 36.000 tam giác", (facade) => {
  const { solid, glow } = buildFacade(facade, TOWN_COLORS.sky);
  const { width, depth, floor } = size(solid);
  expect(width).toBeLessThanOrEqual(8.4);
  expect(depth).toBeLessThanOrEqual(7.4);
  expect(floor).toBeGreaterThanOrEqual(-0.01);
  expect(triangles(solid, glow)).toBeLessThan(36000);
  expect(triangles(glow)).toBeGreaterThan(0);
});

test("nhà của bạn cũng trong mức đó, và mẫu chỉ dựng một lần", () => {
  const { solid, glow } = buildHouse();
  expect(triangles(solid, glow)).toBeLessThan(40000);
  expect(buildHouse()).toBe(buildHouse());
  expect(buildFacade("sach", "#fff")).toBe(buildFacade("sach", "#fff"));
});

test("mọi đồ trang trí đều đứng trên mặt đất", () => {
  for (const [name, build] of Object.entries(PROPS)) {
    const geometry = build();
    expect(triangles(geometry), name).toBeLessThan(8000);
    // A crane flies, and grass has its roots in the ground.
    if (name !== "crane" && name !== "grass") {
      expect(size(geometry).floor, name).toBeGreaterThanOrEqual(-0.01);
    }
  }
});

test.each(DECORATIONS)("đồ trang trí $id có mẫu vừa chỗ của nó", (item) => {
  if (item.kind === "paint") {
    expect(WALL_PAPER[item.id]).toMatch(/^#/);
    return;
  }
  const geometry = DECORATION_MODELS[item.id]();
  const { width, depth, floor } = size(geometry);
  expect(triangles(geometry)).toBeLessThan(6000);
  if (item.kind === "wall") {
    expect(width).toBeLessThanOrEqual(1.5);
    // Nothing goes into the wall.
    expect(geometry.boundingBox!.min.z).toBeGreaterThanOrEqual(-0.01);
    return;
  }
  expect(floor).toBeGreaterThanOrEqual(-0.03);
  expect(width).toBeLessThanOrEqual(item.size[0] + 0.05);
  expect(depth).toBeLessThanOrEqual(item.size[1] + 0.05);
});

test("phòng trống nhẹ hơn 36.000 tam giác", () => {
  expect(triangles(homeFloor(), homeWalls(TOWN_COLORS.pink))).toBeLessThan(
    36000,
  );
});

test("màu của phố giống token của web", () => {
  const css = readFileSync("app/globals.css", "utf8").toLowerCase();
  const { blue, sun, ink, pink, mint, sky, butter, blueLight } = TOWN_COLORS;
  for (const color of [blue, sun, ink, pink, mint, sky, butter, blueLight]) {
    expect(css).toContain(`/* ${color}`);
  }
});

test.each([
  ["đủ sáu cửa hàng", [0, 1, 2, 3, 4, 5]],
  ["chưa có cửa hàng nào", []],
])("cả phố nhẹ hơn 240.000 tam giác khi %s", (_, used) => {
  const empty = emptyPlots(used);
  const lights = streetLights(empty);
  expect(
    triangles(ground(empty), scenery(empty), lights.geometry, land(), clouds()),
  ).toBeLessThan(240000);
  // Each street lamp, and four lanterns between two shops side by side.
  expect(lights.at).toHaveLength(TOWN.lamps.length + (used.length ? 4 * 4 : 0));
});

test("đồi ở xa hàng rào, nên không che người đi phố", () => {
  const { position } = land().attributes;
  const { minX, maxX, minZ, maxZ } = TOWN.bounds;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    if (y < 0.5) continue;
    const far = Math.max(minX - x, x - maxX, minZ - z, z - maxZ);
    // The camera is at most 12 behind the visitor.
    expect(far).toBeGreaterThan(12);
  }
});

test("không cây nào đứng giữa camera và người đứng ở cửa", () => {
  for (const { door } of [...TOWN.plots, TOWN.house]) {
    for (const { x, z } of TOWN.trees) {
      // The camera looks to the north from at most 10 behind the visitor.
      const between = z > door.z + 0.5 && z < door.z + 10;
      if (between) expect(Math.abs(x - door.x)).toBeGreaterThan(2.2);
    }
  }
});
