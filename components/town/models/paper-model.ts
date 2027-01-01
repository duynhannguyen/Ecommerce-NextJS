import {
  BufferGeometry,
  Color,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three";
import { quickShadow } from "./quick-shadow";
import { shadeMesh, splitMesh, type Mesh, type Shade } from "./shade";

export type Vec3 = [number, number, number];
/** A ring of a turned shape: its radius, its height and its normal. */
export type Ring = [radius: number, y: number, out: number, up: number];

const matrixOf = (at: Vec3, turn: Vec3 = [0, 0, 0], scale = 1) =>
  new Matrix4().compose(
    new Vector3(...at),
    new Quaternion().setFromEuler(new Euler(...turn)),
    new Vector3(scale, scale, scale),
  );

/** The corners of a box: three vertices each, one for every side. */
const corner = (sx: number, sy: number, sz: number, axis: number) =>
  ((sx > 0 ? 4 : 0) + (sy > 0 ? 2 : 0) + (sz > 0 ? 1 : 0)) * 3 + axis;

const quad = ([p, q, r, s]: number[]) => [p, q, r, p, r, s];

/**
 * The triangles of a box, the same for every size: its sides, and the strips
 * and tips between them for soft edges. A strip takes the normals of its two
 * sides, so that light rolls over the edge.
 */
const [SHARP_BOX, SOFT_BOX] = (() => {
  const signs = [-1, 1];
  const sides: number[] = [];
  const edges: number[] = [];
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3;
    const c = (a + 2) % 3;
    const id = (sa: number, sb: number, sc: number, axis: number) => {
      const s = [0, 0, 0];
      s[a] = sa;
      s[b] = sb;
      s[c] = sc;
      return corner(s[0], s[1], s[2], axis);
    };
    for (const s of signs) {
      const side = [
        id(s, -1, -1, a),
        id(s, 1, -1, a),
        id(s, 1, 1, a),
        id(s, -1, 1, a),
      ];
      sides.push(...quad(s > 0 ? side : side.reverse()));
      // The edge along `a` between the sides of `b` and `c`.
      for (const t of signs) {
        const edge = [
          id(-1, s, t, b),
          id(1, s, t, b),
          id(1, s, t, c),
          id(-1, s, t, c),
        ];
        edges.push(...quad(s * t > 0 ? edge.reverse() : edge));
      }
    }
  }
  for (const x of signs)
    for (const y of signs)
      for (const z of signs) {
        const tip = [0, 1, 2].map((axis) => corner(x, y, z, axis));
        edges.push(...(x * y * z > 0 ? tip : tip.reverse()));
      }
  return [sides, [...sides, ...edges]];
})();
/** A softer edge than this is too small to see. */
const THINNEST_EDGE = 0.005;

/** How many sides a round thing needs to look round. */
const ROUND: [radius: number, sides: number][] = [
  [1, 32],
  [0.35, 22],
  [0.12, 16],
  [0.065, 10],
  [0.035, 8],
];
const roundness = (radius: number) =>
  ROUND.find(([over]) => radius > over)?.[1] ?? 6;

/**
 * Collects shapes of colored paper into one geometry, so that a whole building
 * is one draw call. The color is in the vertices.
 */
export class PaperModel {
  private mesh: Mesh = { positions: [], normals: [], colors: [], index: [] };
  private matrix = new Matrix4();

  /** The number of vertices so far. */
  get count() {
    return this.mesh.positions.length / 3;
  }

  /** Everything that `draw` adds is moved and turned together. */
  group(at: Vec3, turn: Vec3, draw: (model: this) => void, scale = 1): this {
    const outer = this.matrix;
    this.matrix = outer.clone().multiply(matrixOf(at, turn, scale));
    draw(this);
    this.matrix = outer;
    return this;
  }

  private put(
    positions: ArrayLike<number>,
    normals: ArrayLike<number>,
    index: ArrayLike<number>,
    colorAt: (vertex: number) => ArrayLike<number>,
    matrix: Matrix4,
  ): this {
    const { mesh, count: first } = this;
    const place = this.matrix.clone().multiply(matrix);
    const point = new Vector3();
    for (let i = 0; i < positions.length; i += 3) {
      point.fromArray(positions, i).applyMatrix4(place);
      mesh.positions.push(point.x, point.y, point.z);
      point.fromArray(normals, i).transformDirection(place);
      mesh.normals.push(point.x, point.y, point.z);
      const color = colorAt(i / 3);
      mesh.colors.push(color[0], color[1], color[2]);
    }
    for (let i = 0; i < index.length; i++) mesh.index.push(first + index[i]);
    return this;
  }

  /** `under` is the color of the lowest point. Between them it changes. */
  shape(
    geometry: BufferGeometry,
    color: string,
    matrix = new Matrix4(),
    under = color,
  ): this {
    const { position, normal } = geometry.attributes;
    const index =
      geometry.index?.array ??
      Array.from({ length: position.count }, (_, i) => i);
    const top = new Color(color);
    const low = new Color(under);
    let min = Infinity;
    let max = -Infinity;
    if (under !== color) {
      for (let i = 0; i < position.count; i++) {
        min = Math.min(min, position.getY(i));
        max = Math.max(max, position.getY(i));
      }
    }
    const mixed = new Color();
    const plain = top.toArray();
    return this.put(
      position.array,
      normal.array,
      index,
      under === color
        ? () => plain
        : (i) =>
            mixed
              .lerpColors(low, top, (position.getY(i) - min) / (max - min || 1))
              .toArray(),
      matrix,
    );
  }

  /** A sheet that has another color at each place. It lies on the ground. */
  sheet(
    geometry: BufferGeometry,
    colorAt: (x: number, z: number) => ArrayLike<number>,
  ): this {
    const { position, normal } = geometry.attributes;
    return this.put(
      position.array,
      normal.array,
      geometry.index!.array,
      (i) => colorAt(position.getX(i), position.getZ(i)),
      new Matrix4(),
    );
  }

  /**
   * A box with soft edges. Thin sheets keep a thin edge. `wedge` makes the end
   * at +z wider and the other one narrower: 0.1 is 10 percent.
   */
  box(
    size: Vec3,
    color: string,
    at: Vec3,
    turn?: Vec3,
    soft = 0.035,
    wedge = 0,
  ): this {
    const wanted = Math.min(soft, Math.min(...size) * 0.24);
    const edge = wanted < THINNEST_EDGE ? 0 : wanted;
    const positions: number[] = [];
    const normals: number[] = [];
    for (const sx of [-1, 1])
      for (const sy of [-1, 1])
        for (const sz of [-1, 1]) {
          const s = [sx, sy, sz];
          for (let axis = 0; axis < 3; axis++) {
            for (let i = 0; i < 3; i++) {
              const half = size[i] / 2 - (i === axis ? 0 : edge);
              positions.push(s[i] * half * (i === 0 ? 1 + sz * wedge : 1));
              normals.push(i === axis ? s[i] : 0);
            }
          }
        }
    const plain = new Color(color).toArray();
    return this.put(
      positions,
      normals,
      edge ? SOFT_BOX : SHARP_BOX,
      () => plain,
      matrixOf(at, turn),
    );
  }

  /** Turns a line of rings, from the top to the bottom, around the y axis. */
  spin(rings: Ring[], color: string, at: Vec3, turn?: Vec3, sides = 0): this {
    const widest = Math.max(...rings.map(([radius]) => radius));
    const around = Math.max(sides, roundness(widest));
    const positions: number[] = [];
    const normals: number[] = [];
    const index: number[] = [];
    rings.forEach(([radius, y, out, up], row) => {
      const long = Math.hypot(out, up) || 1;
      for (let i = 0; i <= around; i++) {
        const angle = (i / around) * Math.PI * 2;
        const sin = Math.sin(angle);
        const cos = Math.cos(angle);
        positions.push(sin * radius, y, cos * radius);
        normals.push((sin * out) / long, up / long, (cos * out) / long);
        if (row === rings.length - 1 || i === around) continue;
        const a = row * (around + 1) + i;
        const b = a + around + 1;
        if (rings[row + 1][0] > 0) index.push(a, b, b + 1);
        if (radius > 0) index.push(a, b + 1, a + 1);
      }
    });
    const plain = new Color(color).toArray();
    return this.put(positions, normals, index, () => plain, matrixOf(at, turn));
  }

  /** A round tube with soft rims. `at` is the middle. */
  tube(
    [top, bottom, height]: Vec3,
    sides: number,
    color: string,
    at: Vec3,
    turn?: Vec3,
  ): this {
    const half = height / 2;
    const rim = (radius: number) => Math.min(0.03, radius * 0.25, height * 0.2);
    const a = rim(top);
    const b = rim(bottom);
    const slope = bottom - top;
    return this.spin(
      [
        [0, half, 0, 1],
        [top - a, half, 0, 1],
        [top, half - a, height, slope],
        [bottom, -half + b, height, slope],
        [bottom - b, -half, 0, -1],
        [0, -half, 0, -1],
      ],
      color,
      at,
      turn,
      sides,
    );
  }

  /** A tube with flat sides, as a pencil has. */
  prism(
    [top, bottom, height]: Vec3,
    sides: number,
    color: string,
    at: Vec3,
    turn?: Vec3,
  ): this {
    const flat = new CylinderGeometry(
      top,
      bottom,
      height,
      sides,
    ).toNonIndexed();
    flat.computeVertexNormals();
    return this.shape(flat, color, matrixOf(at, turn));
  }

  cone(
    [radius, height]: [number, number],
    sides: number,
    color: string,
    at: Vec3,
    turn?: Vec3,
  ): this {
    const half = height / 2;
    const rim = Math.min(0.03, radius * 0.2, height * 0.2);
    const tip = radius * 0.08;
    return this.spin(
      [
        [0, half, 0, 1],
        [tip, half - tip, height, radius],
        [radius, -half + rim, height, radius],
        [radius - rim, -half, 0, -1],
        [0, -half, 0, -1],
      ],
      color,
      at,
      turn,
      sides,
    );
  }

  /** A ball, or an egg when the three radii differ. */
  ball(
    radii: Vec3,
    color: string,
    at: Vec3,
    turn?: Vec3,
    under = color,
    around = roundness(Math.max(...radii)),
  ): this {
    const geometry = new SphereGeometry(1, around, Math.ceil(around * 0.65));
    geometry.scale(...radii);
    return this.shape(geometry, color, matrixOf(at, turn), under);
  }

  /** An arm, a leg, a branch: round at both ends. */
  limb(from: Vec3, to: Vec3, color: string, start: number, end = start): this {
    const a = new Vector3(...from);
    const way = new Vector3(...to).sub(a);
    const long = way.length();
    const rings: Ring[] = [];
    const steps = Math.max(start, end) > 0.1 ? 3 : 2;
    for (let i = 0; i <= steps; i++) {
      const angle = (i / steps) * (Math.PI / 2);
      const [out, up] = [Math.sin(angle), Math.cos(angle)];
      rings.push([out * end, long + up * end, out, up]);
    }
    for (let i = 0; i <= steps; i++) {
      const angle = (i / steps) * (Math.PI / 2);
      const [out, up] = [Math.cos(angle), -Math.sin(angle)];
      rings.push([i === steps ? 0 : out * start, up * start, out, up]);
    }
    const turned = new Quaternion().setFromUnitVectors(
      new Vector3(0, 1, 0),
      way.normalize(),
    );
    const { x, y, z } = new Euler().setFromQuaternion(turned);
    return this.spin(rings, color, from, [x, y, z]);
  }

  /** Every three points are a triangle that both sides show. */
  triangles(points: Vec3[], color: string): this {
    const both: Vec3[] = [];
    for (let i = 0; i < points.length; i += 3) {
      const [a, b, c] = points.slice(i, i + 3);
      both.push(a, b, c, c, b, a);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new Float32BufferAttribute(both.flat(), 3),
    );
    geometry.computeVertexNormals();
    return this.shape(geometry, color);
  }

  /** Another model, with its own colors. */
  add(model: BufferGeometry, at: Vec3, turn?: Vec3, scale?: number): this {
    const { position, normal, color } = model.attributes;
    return this.put(
      position.array,
      normal.array,
      model.index!.array,
      (i) => [color.getX(i), color.getY(i), color.getZ(i)],
      matrixOf(at, turn, scale),
    );
  }

  /**
   * Makes the places dark that little light reaches: corners, gaps and the foot
   * of a wall. Call it at the end, and only once. `by` stands here too, and has
   * its shade already.
   */
  shade({
    by,
    ...options
  }: Omit<Shade, "by"> & { by?: PaperModel } = {}): this {
    if (options.split !== 0) splitMesh(this.mesh, options.split ?? 0.6);
    shadeMesh(this.mesh, { ...options, by: by?.mesh });
    return this;
  }

  build(): BufferGeometry {
    const { positions, normals, colors, index } = this.mesh;
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
    geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
    geometry.setIndex(index);
    return geometry;
  }
}

/** One material for all paper. */
export const PAPER_MATERIAL = new MeshLambertMaterial({ vertexColors: true });
PAPER_MATERIAL.onBeforeCompile = quickShadow;

/** Builds a model on its first use only. */
export function once<T>(build: () => T): () => T {
  let made: { value: T } | undefined;
  return () => (made ??= { value: build() }).value;
}
