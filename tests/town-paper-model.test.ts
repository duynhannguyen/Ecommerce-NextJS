import { Vector3, type BufferGeometry } from "three";
import { describe, expect, test } from "vitest";
import { PaperModel } from "@/components/town/models/paper-model";
import { splitMesh } from "@/components/town/models/shade";

const WHITE = "#ffffff";

/** The corners of each triangle, with the mean of their normals. */
function faces(geometry: BufferGeometry) {
  const { position, normal } = geometry.attributes;
  const index = geometry.index!;
  return Array.from({ length: index.count / 3 }, (_, t) => {
    const at = [0, 1, 2].map((k) => index.getX(t * 3 + k));
    const [a, b, c] = at.map((i) =>
      new Vector3().fromBufferAttribute(position, i),
    );
    const mean = at.reduce(
      (sum, i) => sum.add(new Vector3().fromBufferAttribute(normal, i)),
      new Vector3(),
    );
    const flat = b.clone().sub(a).cross(c.clone().sub(a));
    return { a, b, c, mean, flat };
  });
}

const SHAPES: [string, (m: PaperModel) => void][] = [
  ["hộp", (m) => m.box([1, 2, 3], WHITE, [0, 0, 0])],
  ["ống", (m) => m.tube([0.5, 0.8, 1], 8, WHITE, [0, 0, 0])],
  ["nón", (m) => m.cone([0.8, 1], 8, WHITE, [0, 0, 0])],
  ["cầu", (m) => m.ball([1, 0.5, 0.7], WHITE, [0, 0, 0])],
  ["chi", (m) => m.limb([0, 0, 0], [1, 1, 0], WHITE, 0.2, 0.1)],
];

test.each(SHAPES)(
  "%s: mọi mặt quay ra ngoài, cùng phía với ánh sáng",
  (_, draw) => {
    const model = new PaperModel();
    draw(model);
    const all = faces(model.build());
    expect(all.length).toBeGreaterThan(20);
    const middle = all
      .reduce((sum, { a }) => sum.add(a), new Vector3())
      .divideScalar(all.length);
    for (const { a, mean, flat } of all) {
      if (flat.length() < 1e-9) continue;
      expect(flat.dot(mean)).toBeGreaterThan(0);
      expect(flat.dot(a.clone().sub(middle))).toBeGreaterThan(-1e-6);
    }
  },
);

test.each(SHAPES)("%s: kín, mỗi cạnh có đúng hai mặt", (name, draw) => {
  const model = new PaperModel();
  draw(model);
  const edges = new Map<string, number>();
  const key = (p: Vector3) =>
    p
      .toArray()
      .map((v) => Math.round(v * 1e4) + 0)
      .join();
  for (const { a, b, c } of faces(model.build())) {
    const at = [a, b, c].map(key);
    if (new Set(at).size < 3) continue;
    at.forEach((from, i) => {
      const edge = [from, at[(i + 1) % 3]].sort().join("|");
      edges.set(edge, (edges.get(edge) ?? 0) + 1);
    });
  }
  expect(
    [...edges.values()].every((count) => count === 2),
    name,
  ).toBe(true);
});

test("hộp bo cạnh vẫn đúng kích thước", () => {
  const geometry = new PaperModel().box([1, 2, 3], WHITE, [0, 1, 0]).build();
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  expect(min.toArray()).toEqual([-0.5, 0, -1.5]);
  expect(max.toArray()).toEqual([0.5, 2, 1.5]);
});

test("màu chuyển dần từ đỉnh xuống đáy", () => {
  const geometry = new PaperModel()
    .ball([1, 1, 1], "#ffffff", [0, 0, 0], undefined, "#000000")
    .build();
  const { position, color } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    expect(color.getX(i)).toBeCloseTo((position.getY(i) + 1) / 2, 5);
  }
});

describe("bóng ở góc", () => {
  const light = (geometry: BufferGeometry, near: [number, number, number]) => {
    const { position, color } = geometry.attributes;
    const goal = new Vector3(...near);
    let best = { far: Infinity, value: 0 };
    for (let i = 0; i < position.count; i++) {
      const far = new Vector3()
        .fromBufferAttribute(position, i)
        .distanceTo(goal);
      if (far < best.far) best = { far, value: color.getX(i) };
    }
    return best.value;
  };
  const wall = (m: PaperModel) =>
    m
      .box([4, 0.1, 4], WHITE, [0, 0.05, 0])
      .box([4, 3, 0.1], WHITE, [0, 1.5, -2]);

  test("chân tường tối hơn chỗ trống", () => {
    const geometry = wall(new PaperModel()).shade().build();
    expect(light(geometry, [0, 0.1, -1.9])).toBeLessThan(
      light(geometry, [0, 0.1, 1]) - 0.15,
    );
    expect(light(geometry, [0, 0.1, 1])).toBeGreaterThan(0.9);
  });

  test("không chỗ nào đen hẳn, và không chỗ nào sáng lên", () => {
    const { color } = wall(new PaperModel())
      .shade({ dark: 0.4 })
      .build().attributes;
    for (const value of color.array) {
      expect(value).toBeGreaterThanOrEqual(0.399);
      expect(value).toBeLessThanOrEqual(1);
    }
  });
});

test("chia cạnh dài mà lưới vẫn kín", () => {
  const mesh = {
    positions: [0, 0, 0, 5, 0, 0, 5, 1, 0, 0, 1, 0],
    normals: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1],
    colors: new Array(12).fill(1),
    index: [0, 1, 2, 0, 2, 3],
  };
  splitMesh(mesh, 0.7);
  const edges = new Map<string, number>();
  let area = 0;
  for (let t = 0; t < mesh.index.length; t += 3) {
    const at = mesh.index.slice(t, t + 3);
    const [a, b, c] = at.map((i) =>
      new Vector3().fromArray(mesh.positions, i * 3),
    );
    area += b.clone().sub(a).cross(c.clone().sub(a)).z / 2;
    at.forEach((from, i) => {
      const to = at[(i + 1) % 3];
      const edge = [from, to].sort((p, q) => p - q).join();
      edges.set(edge, (edges.get(edge) ?? 0) + 1);
    });
  }
  // Nothing got lost, and only the border has edges of one triangle.
  expect(area).toBeCloseTo(5);
  for (const [edge, count] of edges) {
    const [a, b] = edge
      .split(",")
      .map((i) => new Vector3().fromArray(mesh.positions, Number(i) * 3));
    expect(a.distanceTo(b)).toBeLessThanOrEqual(0.7);
    const border =
      (a.x === b.x && (a.x === 0 || a.x === 5)) ||
      (a.y === b.y && (a.y === 0 || a.y === 1));
    expect(count).toBe(border ? 1 : 2);
  }
});
