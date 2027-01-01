// The things for the study room. A thing on the floor stands on the origin and
// looks to +z. A thing for the wall has its middle at the origin.
import { CircleGeometry, type BufferGeometry } from "three";
import { TOWN_COLORS as C } from "@/lib/town/colors";
import { once, PaperModel, type Vec3 } from "./paper-model";

const FLAT: Vec3 = [-Math.PI / 2, 0, 0];
const thing = (draw: (m: PaperModel) => void, ground = true) =>
  once(() => {
    const m = new PaperModel();
    draw(m);
    return m
      .shade({ cell: 0.06, reach: 0.5, dark: 0.45, split: 0.5, ground })
      .build();
  });

/** A round sheet of paper. `y` keeps two sheets apart, or they flicker. */
const disc = (
  m: PaperModel,
  radius: number,
  color: string,
  [x, y, z]: Vec3,
  sides = 40,
) =>
  m.group([x, y, z], FLAT, (g) =>
    g.shape(new CircleGeometry(radius, sides), color),
  );

const pot = (m: PaperModel, color: string) => {
  m.tube([0.24, 0.17, 0.3], 20, color, [0, 0.15, 0]);
  m.tube([0.27, 0.26, 0.08], 20, color, [0, 0.31, 0]);
  m.tube([0.22, 0.22, 0.02], 20, C.soil, [0, 0.35, 0]);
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

/** Leaves of a kind around a stem: how long, how wide, how far up. */
const leaves = (
  m: PaperModel,
  count: number,
  y: number,
  [long, wide, lift]: Vec3,
  color: string,
) => {
  const rise = -Math.atan2(lift, long);
  for (let i = 0; i < count; i++) {
    m.group([0, y, 0], [0, (i / count) * Math.PI * 2 + y * 3, 0], (g) =>
      g.group([0, 0, 0], [rise, 0, 0], (leaf) =>
        leaf
          .ball([wide, 0.022, long * 0.46], color, [0, 0, long * 0.54])
          .limb([0, 0.012, 0], [0, 0.026, long * 0.8], C.treeDeep, 0.009),
      ),
    );
  }
};

/** Asleep, rolled up like a bun. */
const catBody = (m: PaperModel) => {
  const under = C.orange;
  m.ball([0.36, 0.2, 0.31], under, [0, 0.19, -0.02]);
  for (const x of [-0.14, 0, 0.14]) {
    m.ball([0.035, 0.05, 0.2], C.clay, [x, 0.35 - Math.abs(x) * 0.22, -0.06]);
  }
  m.ball([0.1, 0.07, 0.1], C.white, [0.02, 0.07, 0.25]);
  // The tail comes around to the front.
  m.limb([-0.3, 0.1, 0.02], [-0.2, 0.08, 0.25], under, 0.065);
  m.limb([-0.2, 0.08, 0.25], [0, 0.07, 0.31], under, 0.065, 0.055);
  m.ball([0.062, 0.058, 0.062], C.white, [0.01, 0.07, 0.315]);
  m.group([0.22, 0.2, 0.17], [0, 0.35, 0], (head) => {
    head.ball([0.175, 0.15, 0.155], under, [0, 0, 0]);
    head.ball([0.075, 0.05, 0.05], C.white, [0, -0.05, 0.125]);
    for (const s of [-1, 1]) {
      head.cone([0.06, 0.13], 12, under, [s * 0.1, 0.145, 0], [0, 0, -s * 0.3]);
      head.ball(
        [0.026, 0.035, 0.014],
        C.pink,
        [s * 0.103, 0.14, 0.042],
        [-0.3, 0, -s * 0.3],
      );
      head.limb(
        [s * 0.04, 0.012, 0.15],
        [s * 0.095, 0.014, 0.132],
        C.eye,
        0.008,
      );
    }
    head.ball([0.02, 0.014, 0.014], C.red, [0, -0.02, 0.17]);
  });
};

export const DECORATION_MODELS: Record<string, () => BufferGeometry> = {
  cactus: thing((m) => {
    pot(m, C.clay);
    const arm = (s: number, y: number, high: number) => {
      m.limb([s * 0.08, y, 0], [s * 0.24, y, 0], C.leafDark, 0.055);
      m.limb([s * 0.24, y, 0], [s * 0.24, y + high, 0], C.leafDark, 0.06);
    };
    m.limb([0, 0.36, 0], [0, 0.83, 0], C.leafDark, 0.15, 0.13);
    arm(1, 0.6, 0.17);
    arm(-1, 0.52, 0.14);
    for (let i = 0; i < 18; i++) {
      const turn = i * 2.4;
      m.ball([0.012, 0.012, 0.012], C.white, [
        Math.cos(turn) * 0.143,
        0.42 + (i / 18) * 0.42,
        Math.sin(turn) * 0.143,
      ]);
    }
    for (let i = 0; i < 5; i++) {
      const turn = (i / 5) * Math.PI * 2;
      m.ball([0.05, 0.03, 0.05], C.pink, [
        Math.cos(turn) * 0.055,
        0.965,
        Math.sin(turn) * 0.055,
      ]);
    }
    m.ball([0.035, 0.035, 0.035], C.sun, [0, 0.985, 0]);
  }),
  sunflower: thing((m) => {
    pot(m, C.tile);
    m.limb([0, 0.34, 0], [0, 1.1, 0], C.leafDark, 0.032);
    leaves(m, 3, 0.55, [0.34, 0.1, 0.1], C.leaf);
    m.group([0, 1.15, 0.05], [-0.2, 0, 0], (g) => {
      for (let i = 0; i < 24; i++) {
        const turn = (i / 24) * Math.PI * 2;
        const back = i % 2;
        g.ball(
          [0.045, 0.115, 0.016],
          back ? C.orange : C.sun,
          [Math.sin(turn) * 0.215, Math.cos(turn) * 0.215, back ? 0 : 0.02],
          [0, 0, -turn],
        );
      }
      g.ball([0.15, 0.15, 0.06], C.trunk, [0, 0, 0.03]);
      g.ball([0.1, 0.1, 0.05], C.bearFur, [0, 0, 0.05]);
    });
  }),
  "big-plant": thing((m) => {
    pot(m, C.sun);
    m.limb([0, 0.34, 0], [0, 1.18, 0], C.trunk, 0.05, 0.035);
    leaves(m, 5, 0.7, [0.44, 0.13, 0.16], C.treeDeep);
    leaves(m, 5, 0.98, [0.45, 0.13, 0.28], C.tree);
    leaves(m, 4, 1.18, [0.34, 0.11, 0.42], C.treeLight);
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
    m.box([0.5, 0.28, 0.04], C.plank, [0, 0.21, 0.24]);
    m.ball([0.03, 0.03, 0.03], C.trunk, [0.16, 0.22, 0.275]);
    m.box([0.68, 0.05, 0.56], C.trunk, [0, 0.44, 0]);
    // The glass: a round bowl that is open at the top.
    m.spin(
      [
        [0.17, 0.86, 0.3, 1],
        [0.19, 0.85, 1, 0.4],
        [0.18, 0.82, 1, 0.3],
        [0.25, 0.74, 1, 0.5],
        [0.275, 0.66, 1, 0],
        [0.24, 0.55, 1, -0.6],
        [0.15, 0.475, 0.4, -1],
        [0, 0.47, 0, -1],
      ],
      C.glass,
      [0, 0, 0],
    );
    m.tube([0.165, 0.165, 0.012], 20, C.sky, [0, 0.85, 0]);
    m.ball(
      [0.05, 0.09, 0.02],
      C.glassLight,
      [-0.13, 0.72, 0.225],
      [0, -0.5, 0.3],
    );
    m.limb([0.14, 0.52, 0.2], [0.12, 0.68, 0.23], C.leaf, 0.014);
    // The fish jumps out of the bowl.
    m.group([0, 1, 0], [0, 0, 0.5], (g) => {
      g.ball([0.12, 0.075, 0.055], C.orange, [0, 0, 0]);
      g.ball([0.07, 0.05, 0.018], C.sun, [-0.15, 0.03, 0], [0, 0, -0.6]);
      g.ball([0.07, 0.05, 0.018], C.sun, [-0.15, -0.03, 0], [0, 0, 0.6]);
      g.ball([0.05, 0.035, 0.012], C.sun, [0, 0.075, 0]);
      for (const s of [-1, 1]) {
        g.ball([0.02, 0.02, 0.012], C.white, [0.065, 0.02, s * 0.045]);
        g.ball([0.011, 0.011, 0.008], C.eye, [0.07, 0.02, s * 0.055]);
      }
    });
  }),
  "cat-cushion": thing((m) => {
    m.ball([0.46, 0.1, 0.46], C.rose, [0, 0.1, 0]);
    m.ball([0.36, 0.06, 0.36], C.pink, [0, 0.15, 0]);
    m.ball([0.12, 0.02, 0.1], C.rose, [0, 0.205, 0.06]);
    for (const x of [-0.14, 0, 0.14]) {
      m.ball([0.05, 0.02, 0.055], C.rose, [x, 0.2, x === 0 ? -0.13 : -0.07]);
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
    m.tube([0.2, 0.24, 0.06], 20, C.timber, [0, 0.03, 0]);
    m.limb([0, 0.05, 0], [0, 0.48, 0], C.trunk, 0.045);
    m.limb([-0.26, 0.5, 0], [0.26, 0.5, 0], C.trunk, 0.045);
    m.ball([0.24, 0.27, 0.21], C.blueLight, [0, 0.79, 0]);
    m.ball([0.17, 0.18, 0.1], C.plaster, [0, 0.72, 0.13]);
    for (let i = 0; i < 6; i++) {
      m.ball([0.025, 0.014, 0.01], C.blueLight, [
        -0.07 + (i % 3) * 0.07,
        0.73 - Math.floor(i / 3) * 0.06,
        0.228 - Math.abs((i % 3) - 1) * 0.02,
      ]);
    }
    for (const s of [-1, 1]) {
      m.ball(
        [0.095, 0.095, 0.04],
        C.white,
        [s * 0.09, 0.9, 0.175],
        [0, s * 0.3, 0],
      );
      m.ball([0.045, 0.05, 0.025], C.eye, [s * 0.085, 0.9, 0.212]);
      m.ball([0.015, 0.015, 0.01], C.white, [s * 0.085 + 0.014, 0.92, 0.235]);
      m.cone(
        [0.06, 0.15],
        12,
        C.blueLight,
        [s * 0.15, 1.05, 0],
        [0, 0, -s * 0.35],
      );
      m.ball(
        [0.06, 0.18, 0.12],
        C.tile,
        [s * 0.235, 0.75, -0.01],
        [0, 0, s * 0.2],
      );
      m.ball([0.045, 0.025, 0.05], C.orange, [s * 0.08, 0.545, 0.08]);
    }
    m.cone(
      [0.035, 0.08],
      10,
      C.orange,
      [0, 0.85, 0.225],
      [Math.PI - 0.5, 0, 0],
    );
  }),
  globe: thing((m) => {
    m.tube([0.2, 0.28, 0.08], 24, C.timber, [0, 0.04, 0]);
    m.tube([0.05, 0.08, 0.26], 14, C.trunk, [0, 0.2, 0]);
    m.group([0, 0.72, 0], [0, 0, 0.35], (g) => {
      g.ball([0.34, 0.34, 0.34], C.tile, [0, 0, 0]);
      // Land: flat balls that come a little out of the sea.
      const lands: [number, number, number][] = [
        [0.3, 0.35, 0.19],
        [0.75, -0.25, 0.15],
        [1.7, 0.45, 0.22],
        [2.3, 0, 0.14],
        [3.3, -0.35, 0.18],
        [4.2, 0.3, 0.2],
        [5.2, -0.1, 0.17],
        [5.5, 0.6, 0.12],
      ];
      for (const [turn, up, size] of lands) {
        g.group([0, 0, 0], [0, turn, 0], (side) =>
          side.group([0, 0, 0], [-up, 0, 0], (at) =>
            at.ball([size, size * 0.72, 0.05], C.leaf, [0, 0, 0.3]),
          ),
        );
      }
      for (let i = 0; i < 12; i++) {
        const point = (k: number): Vec3 => {
          const turn = -Math.PI / 2 + (k / 12) * Math.PI;
          return [Math.cos(turn) * 0.385, Math.sin(turn) * 0.385, 0];
        };
        g.limb(point(i), point(i + 1), C.sun, 0.02);
      }
      for (const s of [-1, 1])
        g.ball([0.035, 0.05, 0.035], C.sun, [0, s * 0.37, 0]);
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
    disc(m, 0.94, C.rose, [0, 0.015, 0]);
    disc(m, 0.82, C.paper, [0, 0.022, 0]);
    disc(m, 0.33, C.rose, [0, 0.03, 0.2]);
    for (const [x, z] of [
      [-0.42, -0.08],
      [-0.16, -0.36],
      [0.16, -0.36],
      [0.42, -0.08],
    ]) {
      disc(m, 0.13, C.rose, [x, 0.03, z]);
    }
  }),
  "moon-rug": thing((m) => {
    disc(m, 0.95, C.ink, [0, 0.015, 0]);
    disc(m, 0.62, C.sun, [-0.08, 0.022, 0.05]);
    disc(m, 0.52, C.ink, [0.14, 0.03, -0.06]);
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
  }, false),
  "cat-picture": thing((m) => {
    frame(m, C.pink, C.ink);
    m.group([0, -0.05, 0.08], [0, 0, 0], (g) => {
      g.ball([0.25, 0.21, 0.03], C.catFur, [0, 0, 0]);
      for (const s of [-1, 1]) {
        g.cone(
          [0.085, 0.19],
          14,
          C.catFur,
          [s * 0.15, 0.21, 0],
          [0, 0, -s * 0.3],
        );
        g.ball([0.028, 0.038, 0.012], C.eye, [s * 0.09, 0.03, 0.026]);
        g.ball([0.075, 0.055, 0.02], C.white, [s * 0.045, -0.075, 0.02]);
        g.ball([0.04, 0.02, 0.01], C.blush, [s * 0.16, -0.035, 0.022]);
      }
      g.ball([0.024, 0.016, 0.014], C.red, [0, -0.045, 0.036]);
    });
  }, false),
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
  }, false),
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
  }, false),
};

/** The wall behind the furniture. A paper of the shop, or of a decoration. */
export const WALL_PAPER: Record<string, string> = {
  "green-walls": C.mint,
  "pink-walls": C.pink,
  "night-walls": C.blueLight,
};
