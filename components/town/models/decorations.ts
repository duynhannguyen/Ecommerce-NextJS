// The things for the study room. A thing on the floor stands on the origin and
// looks to +z. A thing for the wall has its middle at the origin.
import { CircleGeometry, type BufferGeometry } from "three";
import { TOWN_COLORS as C } from "@/lib/town/colors";
import { once, PaperModel, type Vec3 } from "./paper-model";

const FLAT: Vec3 = [-Math.PI / 2, 0, 0];
const thing = (draw: (m: PaperModel) => void) =>
  once(() => {
    const m = new PaperModel();
    draw(m);
    return m.build();
  });

/** A round sheet of paper. `y` keeps two sheets apart, or they flicker. */
const disc = (
  m: PaperModel,
  radius: number,
  color: string,
  [x, y, z]: Vec3,
  sides = 10,
) =>
  m.group([x, y, z], FLAT, (g) =>
    g.shape(new CircleGeometry(radius, sides), color),
  );

const pot = (m: PaperModel, color: string) => {
  m.tube([0.24, 0.17, 0.3], 7, color, [0, 0.15, 0]);
  m.tube([0.27, 0.27, 0.07], 7, C.paper, [0, 0.31, 0]);
};

/** A frame with paper in it. It hangs with its back at z = 0. */
const frame = (m: PaperModel, paper: string, wood: string = C.wood) => {
  m.box([1.05, 0.85, 0.06], wood, [0, 0, 0.03]);
  m.box([0.91, 0.71, 0.02], paper, [0, 0, 0.065]);
};

const star = (m: PaperModel, at: Vec3, size: number, color: string) => {
  const point = (i: number): Vec3 => {
    const angle = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const radius = i % 2 ? size * 0.45 : size;
    return [
      at[0] + Math.cos(angle) * radius,
      at[1] + Math.sin(angle) * radius,
      at[2],
    ];
  };
  for (let i = 0; i < 10; i++) m.triangles([at, point(i), point(i + 1)], color);
};

/** Three leaves of a kind around a stem. */
const leaves = (
  m: PaperModel,
  count: number,
  y: number,
  [long, wide, lift]: Vec3,
  color: string,
) => {
  for (let i = 0; i < count; i++) {
    m.group([0, y, 0], [0, (i / count) * Math.PI * 2 + y * 3, 0], (g) =>
      g.triangles(
        [
          [0, 0, 0],
          [wide, lift * 0.7, long * 0.5],
          [0, lift, long],
          [0, 0, 0],
          [0, lift, long],
          [-wide, lift * 0.7, long * 0.5],
        ],
        color,
      ),
    );
  }
};

const catBody = (m: PaperModel) => {
  // Asleep, rolled up like a bun.
  m.tube([0.24, 0.36, 0.26], 8, C.orange, [0, 0.13, 0]);
  m.tube([0.1, 0.24, 0.07], 8, C.orange, [0, 0.29, 0]);
  m.group([0.24, 0.16, 0.2], [0, 0.6, 0], (head) => {
    head.tube([0.13, 0.17, 0.22], 6, C.orange, [0, 0.06, 0]);
    for (const s of [-1, 1]) {
      head.cone([0.06, 0.12], 4, C.orange, [s * 0.09, 0.21, 0]);
      head.box([0.07, 0.015, 0.02], C.ink, [s * 0.06, 0.07, 0.15]);
    }
    head.box([0.04, 0.03, 0.03], C.rose, [0, 0.03, 0.16]);
  });
  m.box([0.36, 0.1, 0.1], C.paper, [-0.12, 0.06, 0.32], [0, 0.35, 0]);
};

export const DECORATION_MODELS: Record<string, () => BufferGeometry> = {
  cactus: thing((m) => {
    pot(m, C.rose);
    m.tube([0.13, 0.15, 0.55], 6, C.leafDark, [0, 0.6, 0]);
    m.box([0.24, 0.1, 0.1], C.leafDark, [0.18, 0.6, 0]);
    m.tube([0.06, 0.06, 0.22], 5, C.leafDark, [0.28, 0.7, 0]);
    m.box([0.2, 0.09, 0.09], C.leafDark, [-0.17, 0.5, 0]);
    m.tube([0.05, 0.05, 0.2], 5, C.leafDark, [-0.25, 0.59, 0]);
    star(m, [0, 0.93, 0.08], 0.12, C.pink);
  }),
  sunflower: thing((m) => {
    pot(m, C.blue);
    m.tube([0.03, 0.04, 0.8], 5, C.leafDark, [0, 0.72, 0]);
    leaves(m, 3, 0.55, [0.34, 0.1, 0.1], C.leaf);
    m.group([0, 1.15, 0.05], [-0.2, 0, 0], (g) => {
      star(g, [0, 0, 0.02], 0.34, C.sun);
      g.group([0, 0, 0], [0, 0, 0.31], (h) =>
        star(h, [0, 0, 0], 0.34, C.orange),
      );
      g.tube(
        [0.14, 0.14, 0.06],
        8,
        C.bearFur,
        [0, 0, 0.03],
        [Math.PI / 2, 0, 0],
      );
    });
  }),
  "big-plant": thing((m) => {
    pot(m, C.sun);
    m.tube([0.04, 0.06, 0.9], 5, C.wood, [0, 0.75, 0]);
    leaves(m, 5, 0.7, [0.44, 0.15, 0.16], C.leafDark);
    leaves(m, 5, 0.98, [0.46, 0.15, 0.28], C.leaf);
    leaves(m, 4, 1.18, [0.34, 0.13, 0.42], C.mint);
  }),
  swing: thing((m) => {
    for (const s of [-1, 1]) {
      for (const lean of [-1, 1]) {
        m.box(
          [0.08, 1.75, 0.08],
          C.wood,
          [s * 0.86, 0.85, lean * 0.2],
          [-lean * 0.23, 0, 0],
        );
      }
      m.box([0.025, 1.15, 0.025], C.ink, [s * 0.5, 1.1, 0]);
    }
    m.box([1.9, 0.1, 0.1], C.wood, [0, 1.68, 0]);
    m.box([1.2, 0.08, 0.42], C.plank, [0, 0.52, 0]);
    m.box([0.4, 0.3, 0.12], C.rose, [-0.3, 0.7, -0.1], [-0.2, 0, 0]);
    m.box([0.4, 0.3, 0.12], C.mint, [0.3, 0.7, -0.1], [-0.2, 0, 0]);
    leaves(m, 3, 1.72, [0.3, 0.1, 0.05], C.leaf);
  }),
  "fish-bowl": thing((m) => {
    m.box([0.62, 0.42, 0.5], C.wood, [0, 0.21, 0]);
    m.box([0.68, 0.05, 0.56], C.butter, [0, 0.44, 0]);
    m.tube([0.26, 0.18, 0.12], 8, C.sky, [0, 0.53, 0]);
    m.tube([0.2, 0.26, 0.18], 8, C.sky, [0, 0.68, 0]);
    // The fish jumps out of the bowl.
    m.group([0, 0.93, 0], [0, 0, 0.4], (g) => {
      g.triangles(
        [
          [-0.14, 0, 0],
          [0, 0.08, 0],
          [0.13, 0, 0],
          [-0.14, 0, 0],
          [0, -0.08, 0],
          [0.13, 0, 0],
        ],
        C.orange,
      );
      g.triangles(
        [
          [-0.12, 0, 0],
          [-0.25, 0.09, 0],
          [-0.25, -0.09, 0],
        ],
        C.sun,
      );
    });
  }),
  "cat-cushion": thing((m) => {
    m.tube([0.42, 0.46, 0.16], 10, C.rose, [0, 0.08, 0]);
    disc(m, 0.33, C.pink, [0, 0.165, 0]);
    disc(m, 0.1, C.rose, [0, 0.17, 0.05]);
    for (const x of [-0.13, 0, 0.13]) {
      disc(m, 0.05, C.rose, [x, 0.17, x === 0 ? -0.14 : -0.09], 7);
    }
  }),
  "cat-tree": thing((m) => {
    m.box([0.8, 0.1, 0.8], C.butter, [0, 0.05, 0]);
    m.tube([0.1, 0.1, 1.3], 8, C.wood, [-0.15, 0.7, -0.1]);
    for (let i = 0; i < 6; i++) {
      m.tube([0.115, 0.115, 0.05], 8, C.line, [-0.15, 0.25 + i * 0.19, -0.1]);
    }
    m.box([0.5, 0.07, 0.46], C.rose, [0.12, 0.78, 0.05]);
    m.box([0.56, 0.08, 0.52], C.pink, [-0.12, 1.36, -0.08]);
    m.box([0.012, 0.3, 0.012], C.ink, [0.28, 0.6, 0.2]);
    m.tube([0.06, 0.06, 0.1], 6, C.sun, [0.28, 0.43, 0.2]);
  }),
  "sleepy-cat": thing(catBody),
  owl: thing((m) => {
    m.tube([0.05, 0.07, 0.5], 5, C.wood, [0, 0.25, 0]);
    m.box([0.56, 0.06, 0.08], C.wood, [0, 0.5, 0]);
    m.tube([0.2, 0.25, 0.42], 7, C.blueLight, [0, 0.76, 0]);
    m.triangles(
      [
        [-0.16, 0.86, 0.22],
        [0.16, 0.86, 0.22],
        [0, 0.58, 0.26],
      ],
      C.paper,
    );
    for (const s of [-1, 1]) {
      m.tube(
        [0.09, 0.09, 0.03],
        8,
        C.white,
        [s * 0.1, 0.92, 0.2],
        [Math.PI / 2, 0, 0],
      );
      m.box([0.05, 0.05, 0.03], C.ink, [s * 0.09, 0.92, 0.23]);
      m.cone([0.07, 0.16], 4, C.blue, [s * 0.14, 1.04, 0]);
      m.triangles(
        [
          [s * 0.2, 0.92, 0.05],
          [s * 0.36, 0.6, -0.04],
          [s * 0.2, 0.58, -0.1],
        ],
        C.blue,
      );
    }
    m.cone([0.04, 0.1], 4, C.sun, [0, 0.85, 0.24], [Math.PI, 0, 0]);
  }),
  globe: thing((m) => {
    m.tube([0.2, 0.27, 0.1], 8, C.wood, [0, 0.05, 0]);
    m.tube([0.04, 0.04, 0.3], 6, C.sun, [0, 0.24, 0]);
    m.group([0, 0.72, 0], [0, 0, 0.35], (g) => {
      g.tube([0.2, 0.34, 0.2], 9, C.blue, [0, 0.22, 0]);
      g.tube([0.34, 0.34, 0.24], 9, C.blueLight, [0, 0, 0]);
      g.tube([0.34, 0.2, 0.2], 9, C.blue, [0, -0.22, 0]);
      g.box([0.26, 0.2, 0.05], C.leaf, [0.05, 0.06, 0.32]);
      g.box([0.05, 0.22, 0.24], C.leaf, [0.32, -0.02, 0.02]);
      g.box([0.24, 0.16, 0.05], C.leaf, [-0.1, -0.04, -0.32]);
      g.box([0.04, 0.92, 0.04], C.sun, [0, 0, 0]);
    });
  }),
  telescope: thing((m) => {
    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * Math.PI * 2;
      m.box(
        [0.05, 0.95, 0.05],
        C.wood,
        [Math.sin(angle) * 0.17, 0.45, Math.cos(angle) * 0.17],
        [-Math.cos(angle) * 0.36, 0, Math.sin(angle) * 0.36],
      );
    }
    m.group([0, 0.98, 0], [Math.PI / 2 - 0.6, 0, 0], (g) => {
      g.tube([0.13, 0.13, 0.5], 8, C.blue, [0, 0.2, 0]);
      g.tube([0.15, 0.15, 0.07], 8, C.sun, [0, 0.45, 0]);
      g.tube([0.09, 0.09, 0.3], 8, C.ink, [0, -0.18, 0]);
      g.tube([0.11, 0.11, 0.05], 8, C.sun, [0, -0.33, 0]);
    });
  }),

  "grass-rug": thing((m) => {
    m.box([2.8, 0.03, 1.8], C.leaf, [0, 0.015, 0]);
    m.box([2.6, 0.02, 1.6], C.mint, [0, 0.03, 0]);
    for (const [x, z, color] of [
      [-0.9, -0.4, C.white],
      [0.2, 0.45, C.pink],
      [0.95, -0.2, C.sun],
      [-0.3, 0, C.white],
    ] as const) {
      m.group([x, 0.045, z], FLAT, (g) => star(g, [0, 0, 0], 0.16, color));
    }
  }),
  "paw-rug": thing((m) => {
    disc(m, 0.94, C.rose, [0, 0.015, 0], 12);
    disc(m, 0.82, C.paper, [0, 0.022, 0], 12);
    disc(m, 0.33, C.rose, [0, 0.03, 0.2], 9);
    for (const [x, z] of [
      [-0.42, -0.08],
      [-0.16, -0.36],
      [0.16, -0.36],
      [0.42, -0.08],
    ]) {
      disc(m, 0.13, C.rose, [x, 0.03, z], 7);
    }
  }),
  "moon-rug": thing((m) => {
    disc(m, 0.95, C.ink, [0, 0.015, 0], 14);
    disc(m, 0.62, C.sun, [-0.08, 0.022, 0.05], 12);
    disc(m, 0.52, C.ink, [0.14, 0.03, -0.06], 12);
    for (const [x, z] of [
      [0.3, 0.1],
      [0.55, -0.35],
      [0.05, -0.65],
    ]) {
      m.group([x, 0.04, z], FLAT, (g) => star(g, [0, 0, 0], 0.12, C.butter));
    }
  }),

  "leaf-picture": thing((m) => {
    frame(m, C.paper);
    m.box([0.02, 0.5, 0.02], C.leafDark, [0, 0, 0.08]);
    for (const y of [-0.16, 0, 0.16]) {
      for (const s of [-1, 1]) {
        m.triangles(
          [
            [0, y - 0.05, 0.085],
            [s * 0.28, y + 0.12, 0.085],
            [s * 0.1, y - 0.02, 0.085],
          ],
          C.leaf,
        );
      }
    }
  }),
  "cat-picture": thing((m) => {
    frame(m, C.pink, C.ink);
    m.group([0, -0.05, 0.08], [0, 0, 0], (g) => {
      g.shape(new CircleGeometry(0.24, 9), C.catFur);
      for (const s of [-1, 1]) {
        g.triangles(
          [
            [s * 0.06, 0.2, 0.004],
            [s * 0.23, 0.08, 0.004],
            [s * 0.2, 0.34, 0.004],
          ],
          C.catFur,
        );
        g.box([0.04, 0.06, 0.01], C.ink, [s * 0.09, 0.03, 0.01]);
      }
      g.box([0.05, 0.03, 0.01], C.rose, [0, -0.05, 0.01]);
    });
  }),
  "star-picture": thing((m) => {
    frame(m, C.ink, C.sun);
    const stars: [number, number][] = [
      [-0.32, 0.18],
      [-0.12, 0.08],
      [0.04, 0.16],
      [0.2, 0.02],
      [0.14, -0.18],
      [0.34, -0.16],
    ];
    stars.forEach(([x, y], i) => {
      star(m, [x, y, 0.09], 0.07, i % 2 ? C.sun : C.white);
      const next = stars[i + 1];
      if (!next) return;
      const long = Math.hypot(next[0] - x, next[1] - y);
      m.box(
        [long, 0.01, 0.006],
        C.blueLight,
        [(x + next[0]) / 2, (y + next[1]) / 2, 0.08],
        [0, 0, Math.atan2(next[1] - y, next[0] - x)],
      );
    });
  }),
  "star-lights": thing((m) => {
    for (let i = 0; i < 6; i++) {
      const x = -0.6 + i * 0.24;
      const y = 0.25 - Math.sin((i / 5) * Math.PI) * 0.28;
      const next = 0.25 - Math.sin(((i + 1) / 5) * Math.PI) * 0.28;
      if (i < 5) {
        m.box(
          [0.27, 0.015, 0.015],
          C.ink,
          [x + 0.12, (y + next) / 2, 0.05],
          [0, 0, Math.atan2(next - y, 0.24)],
        );
      }
      star(m, [x, y - 0.12, 0.08], 0.12, i % 2 ? C.sun : C.glow);
    }
  }),
};

/** The wall behind the furniture. A paper of the shop, or of a decoration. */
export const WALL_PAPER: Record<string, string> = {
  "green-walls": C.mint,
  "pink-walls": C.pink,
  "night-walls": C.blueLight,
};
