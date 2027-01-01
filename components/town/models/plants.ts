import { TOWN_COLORS as C } from "@/lib/town/colors";
import type { PaperModel, Vec3 } from "./paper-model";

/** Small flowers over leaves, in a row along x. */
export function flowers(
  m: PaperModel,
  [x, y, z]: Vec3,
  width: number,
  colors: string[] = [C.red, C.sun, C.pink, C.white],
) {
  const count = Math.max(2, Math.round(width / 0.17));
  for (let i = 0; i < count; i++) {
    const at = x - width / 2 + ((i + 0.5) * width) / count;
    const deep = i % 2 ? 0.05 : -0.05;
    m.ball([0.12, 0.1, 0.12], C.tree, [at, y, z + deep], undefined, C.treeDeep);
    m.ball([0.055, 0.05, 0.055], colors[i % colors.length], [
      at + 0.02,
      y + 0.1,
      z + deep + 0.04,
    ]);
    m.ball([0.045, 0.04, 0.045], colors[(i + 1) % colors.length], [
      at - 0.06,
      y + 0.05,
      z + deep + 0.09,
    ]);
  }
}

/** A clay pot with a round plant. */
export function pot(m: PaperModel, at: Vec3, size = 1, bloom?: string) {
  m.group(
    at,
    [0, 0, 0],
    (g) => {
      g.tube([0.2, 0.14, 0.3], 12, C.clay, [0, 0.15, 0]);
      g.tube([0.23, 0.22, 0.08], 12, C.clay, [0, 0.31, 0]);
      g.ball([0.27, 0.25, 0.27], C.tree, [0, 0.52, 0], undefined, C.treeDeep);
      if (!bloom) return;
      for (let i = 0; i < 9; i++) {
        const turn = i * 2.4;
        const up = 0.15 + (i / 9) * 0.8;
        const out = Math.sqrt(1 - up * up);
        g.ball([0.045, 0.045, 0.045], bloom, [
          Math.cos(turn) * out * 0.27,
          0.52 + up * 0.25,
          Math.sin(turn) * out * 0.27,
        ]);
      }
    },
    size,
  );
}
