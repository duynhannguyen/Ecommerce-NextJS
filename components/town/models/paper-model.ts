import {
  BoxGeometry,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
} from "three";

export type Vec3 = [number, number, number];

const matrixOf = (at: Vec3, turn: Vec3 = [0, 0, 0], scale = 1) =>
  new Matrix4().compose(
    new Vector3(...at),
    new Quaternion().setFromEuler(new Euler(...turn)),
    new Vector3(scale, scale, scale),
  );

/**
 * Collects shapes of flat colored paper into one geometry, so that a whole
 * building is one draw call. The color is in the vertices.
 */
export class PaperModel {
  private positions: number[] = [];
  private colors: number[] = [];
  private matrix = new Matrix4();

  /** The number of vertices so far. */
  get count() {
    return this.positions.length / 3;
  }

  /** Everything that `draw` adds is moved and turned together. */
  group(at: Vec3, turn: Vec3, draw: (model: this) => void, scale = 1): this {
    const outer = this.matrix;
    this.matrix = outer.clone().multiply(matrixOf(at, turn, scale));
    draw(this);
    this.matrix = outer;
    return this;
  }

  shape(geometry: BufferGeometry, color: string, matrix = new Matrix4()): this {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    const { position } = flat.attributes;
    const place = this.matrix.clone().multiply(matrix);
    const point = new Vector3();
    const { r, g, b } = new Color(color);
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(place);
      this.positions.push(point.x, point.y, point.z);
      this.colors.push(r, g, b);
    }
    return this;
  }

  box(size: Vec3, color: string, at: Vec3, turn?: Vec3): this {
    return this.shape(new BoxGeometry(...size), color, matrixOf(at, turn));
  }

  /** `at` is the middle. */
  tube(
    [top, bottom, height]: Vec3,
    sides: number,
    color: string,
    at: Vec3,
    turn?: Vec3,
  ): this {
    const geometry = new CylinderGeometry(top, bottom, height, sides);
    return this.shape(geometry, color, matrixOf(at, turn));
  }

  cone(
    [radius, height]: [number, number],
    sides: number,
    color: string,
    at: Vec3,
    turn?: Vec3,
  ): this {
    const geometry = new ConeGeometry(radius, height, sides);
    return this.shape(geometry, color, matrixOf(at, turn));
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
    return this.shape(geometry, color);
  }

  /** Another model, with its own colors. */
  add(model: BufferGeometry, at: Vec3, turn?: Vec3, scale?: number): this {
    const { position, color } = model.attributes;
    const place = this.matrix.clone().multiply(matrixOf(at, turn, scale));
    const point = new Vector3();
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(place);
      this.positions.push(point.x, point.y, point.z);
      this.colors.push(color.getX(i), color.getY(i), color.getZ(i));
    }
    return this;
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new Float32BufferAttribute(this.positions, 3),
    );
    geometry.setAttribute("color", new Float32BufferAttribute(this.colors, 3));
    // Without an index each triangle keeps its own normal: flat paper.
    geometry.computeVertexNormals();
    return geometry;
  }
}

/** One material for all paper. */
export const PAPER_MATERIAL = new MeshLambertMaterial({ vertexColors: true });

/** Builds a model on its first use only. */
export function once<T>(build: () => T): () => T {
  let made: { value: T } | undefined;
  return () => (made ??= { value: build() }).value;
}
