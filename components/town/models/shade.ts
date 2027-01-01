// Soft shade in the corners, worked out once when a model is made. It is in the
// colors of the vertices, so it costs nothing while the visitor walks.

export type Mesh = {
  positions: number[];
  normals: number[];
  colors: number[];
  index: number[];
};

export type Shade = {
  /** The size of the cells that the model is measured in. */
  cell?: number;
  /** Things farther away than this take no light. */
  reach?: number;
  /** How bright the darkest corner stays. */
  dark?: number;
  /** The longest edge of a triangle, so that shade has where to end. 0: as is. */
  split?: number;
  /** The model stands on the ground, which also takes light. */
  ground?: boolean;
  /** Something else that takes light here and keeps its own colors. */
  by?: Mesh;
};

/** Cuts long edges in half until none is longer than `longest`. */
export function splitMesh(mesh: Mesh, longest: number) {
  const { positions, normals, colors } = mesh;
  const limit = longest * longest;
  for (let round = 0; round < 6; round++) {
    const size = positions.length / 3;
    const halves = new Map<number, number>();
    /** The vertex in the middle of a long edge, or -1. */
    const half = (a: number, b: number): number => {
      const [i, j] = [a * 3, b * 3];
      const x = positions[i] - positions[j];
      const y = positions[i + 1] - positions[j + 1];
      const z = positions[i + 2] - positions[j + 2];
      if (x * x + y * y + z * z <= limit) return -1;
      const key = a < b ? a * size + b : b * size + a;
      const known = halves.get(key);
      if (known !== undefined) return known;
      const made = positions.length / 3;
      const normal = [0, 0, 0];
      for (let k = 0; k < 3; k++) {
        positions.push((positions[i + k] + positions[j + k]) / 2);
        colors.push((colors[i + k] + colors[j + k]) / 2);
        normal[k] = normals[i + k] + normals[j + k];
      }
      const long = Math.hypot(...normal) || 1;
      normals.push(normal[0] / long, normal[1] / long, normal[2] / long);
      halves.set(key, made);
      return made;
    };
    const next: number[] = [];
    for (let t = 0; t < mesh.index.length; t += 3) {
      let [a, b, c] = [mesh.index[t], mesh.index[t + 1], mesh.index[t + 2]];
      let [ab, bc, ca] = [half(a, b), half(b, c), half(c, a)];
      const cuts = Number(ab >= 0) + Number(bc >= 0) + Number(ca >= 0);
      if (cuts === 0) next.push(a, b, c);
      else if (cuts === 3) {
        next.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
      } else {
        // Turn the triangle: with one cut it is on ab, with two not on ca.
        while (cuts === 1 ? ab < 0 : ca >= 0) {
          [a, b, c] = [b, c, a];
          [ab, bc, ca] = [bc, ca, ab];
        }
        if (cuts === 1) next.push(a, ab, c, ab, b, c);
        else next.push(ab, b, bc, a, ab, bc, a, bc, c);
      }
    }
    mesh.index = next;
    if (halves.size === 0) return;
  }
}

/** Directions that are spread evenly over a ball. */
const WAYS = Array.from({ length: 26 }, (_, i) => {
  const y = 1 - ((i + 0.5) / 26) * 2;
  const r = Math.sqrt(1 - y * y);
  const angle = i * 2.39996;
  return [Math.cos(angle) * r, y, Math.sin(angle) * r];
});

/** Multiplies each color by how much of the sky its vertex sees. */
export function shadeMesh(
  mesh: Mesh,
  { cell = 0.14, reach = 1.1, dark = 0.34, ground = true, by }: Shade,
) {
  const { positions, normals, colors } = mesh;
  if (positions.length === 0) return;
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  positions.forEach((value, i) => {
    low[i % 3] = Math.min(low[i % 3], value);
    high[i % 3] = Math.max(high[i % 3], value);
  });
  const [nx, ny, nz] = low.map((l, k) => Math.ceil((high[k] - l) / cell) + 2);
  const full = new Uint8Array(nx * ny * nz);
  const at = (x: number, y: number, z: number) => {
    const i = Math.floor((x - low[0]) / cell) + 1;
    const j = Math.floor((y - low[1]) / cell) + 1;
    const k = Math.floor((z - low[2]) / cell) + 1;
    return i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz
      ? -1
      : (k * ny + j) * nx + i;
  };

  // Mark the cells that a triangle goes through.
  const mark = ({ positions, index }: Mesh) => {
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3];
      const side = (p: number, q: number) =>
        Math.hypot(
          positions[p] - positions[q],
          positions[p + 1] - positions[q + 1],
          positions[p + 2] - positions[q + 2],
        );
      const steps =
        Math.ceil(
          Math.max(side(a, b), side(b, c), side(c, a)) / (cell * 0.8),
        ) || 1;
      for (let u = 0; u <= steps; u++) {
        for (let v = 0; v <= steps - u; v++) {
          const [p, q] = [u / steps, v / steps];
          const r = 1 - p - q;
          const found = at(
            positions[a] * p + positions[b] * q + positions[c] * r,
            positions[a + 1] * p + positions[b + 1] * q + positions[c + 1] * r,
            positions[a + 2] * p + positions[b + 2] * q + positions[c + 2] * r,
          );
          if (found >= 0) full[found] = 1;
        }
      }
    }
  };
  mark(mesh);
  if (by) mark(by);

  const first = cell * 1.5;
  for (let i = 0; i < positions.length; i += 3) {
    const [n0, n1, n2] = [normals[i], normals[i + 1], normals[i + 2]];
    // A little off the surface, so that it does not find itself.
    const x = positions[i] + n0 * first;
    const y = positions[i + 1] + n1 * first;
    const z = positions[i + 2] + n2 * first;
    let taken = 0;
    let all = 0;
    for (const [dx, dy, dz] of WAYS) {
      const weight = dx * n0 + dy * n1 + dz * n2;
      if (weight < 0.12) continue;
      all += weight;
      for (let far = 0; far < reach; far += cell) {
        const height = y + dy * far;
        const found = at(x + dx * far, height, z + dz * far);
        if ((ground && height < 0) || (found >= 0 && full[found])) {
          taken += weight * (1 - far / reach);
          break;
        }
      }
    }
    const light = Math.max(dark, 1 - (taken / all) * (1 - dark) * 1.15);
    // Towards a cool violet, not towards black.
    colors[i] *= light;
    colors[i + 1] *= light ** 0.98;
    colors[i + 2] *= light ** 0.84;
  }
}
