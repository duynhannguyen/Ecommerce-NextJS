import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { buildFacade, buildHouse } from "@/components/town/models/facades";
import { PaperModel } from "@/components/town/models/paper-model";
import { PROPS } from "@/components/town/models/props";
import { TOWN_COLORS } from "@/lib/town/colors";
import type { Facade } from "@/lib/town/shops";

test("gom các khối thành một geometry có màu ở đỉnh", () => {
  const geometry = new PaperModel()
    .box([1, 1, 1], "#ff0000", [0, 0, 0])
    .box([1, 1, 1], "#0000ff", [2, 0, 0])
    .build();
  expect(geometry.index).toBeNull();
  expect(geometry.attributes.position.count).toBe(72);
  expect(geometry.attributes.normal.count).toBe(72);
  const { color } = geometry.attributes;
  expect([color.getX(0), color.getZ(0)]).toEqual([1, 0]);
  expect([color.getX(71), color.getZ(71)]).toEqual([0, 1]);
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
  geometries.reduce((sum, g) => sum + g.attributes.position.count / 3, 0);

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
test.each(FACADES)("mặt tiền %s vừa mảnh đất, dưới 4.000 tam giác", (facade) => {
  const { solid, glow } = buildFacade(facade, TOWN_COLORS.sky);
  const { width, depth, floor } = size(solid);
  expect(width).toBeLessThanOrEqual(8.4);
  expect(depth).toBeLessThanOrEqual(7.4);
  expect(floor).toBeGreaterThanOrEqual(-0.01);
  expect(triangles(solid, glow)).toBeLessThan(4000);
  expect(triangles(glow)).toBeGreaterThan(0);
});

test("nhà của bạn cũng trong mức đó, và mẫu chỉ dựng một lần", () => {
  const { solid, glow } = buildHouse();
  expect(triangles(solid, glow)).toBeLessThan(4000);
  expect(buildHouse()).toBe(buildHouse());
  expect(buildFacade("sach", "#fff")).toBe(buildFacade("sach", "#fff"));
});

test("mọi đồ trang trí đều đứng trên mặt đất", () => {
  for (const [name, build] of Object.entries(PROPS)) {
    const geometry = build();
    expect(triangles(geometry), name).toBeLessThan(1500);
    if (name !== "crane") {
      expect(size(geometry).floor, name).toBeGreaterThanOrEqual(-0.01);
    }
  }
});

test("màu của phố giống token của web", () => {
  const css = readFileSync("app/globals.css", "utf8").toLowerCase();
  const { blue, sun, ink, pink, mint, sky, butter, blueLight } = TOWN_COLORS;
  for (const color of [blue, sun, ink, pink, mint, sky, butter, blueLight]) {
    expect(css).toContain(`/* ${color}`);
  }
});
