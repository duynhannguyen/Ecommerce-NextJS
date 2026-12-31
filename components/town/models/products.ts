// What stands on the shelves. Each thing stands on the origin, looks to +z, and
// fits one place of a shelf: 0.8 wide, 0.5 deep and 0.88 high.
import {
  CircleGeometry,
  Color,
  SRGBColorSpace,
  TorusGeometry,
  type BufferGeometry,
} from "three";
import { TOWN_COLORS as C } from "@/lib/town/colors";
import type { Motif, ProductKind, ProductLook } from "@/lib/town/product-look";
import { PaperModel, type Vec3 } from "./paper-model";
import { pencil } from "./parts";

type Draw = (m: PaperModel, look: ProductLook) => void;

const QUARTER = Math.PI / 2;
const NO_TURN: Vec3 = [0, 0, 0];
/** Lies on its side, with the flat ends to the front and the back. */
const TO_FRONT: Vec3 = [QUARTER, 0, 0];
const METAL = C.metal;
const DARK = C.case;
const RAINBOW = [
  C.rose,
  C.orange,
  C.sun,
  C.leaf,
  C.sky,
  C.blue,
  C.blueLight,
  C.pink,
];

/** Black paper has no edges. This keeps a little light in it. */
const paper = (color: string) => {
  const made = new Color(color);
  const { l } = made.getHSL({ h: 0, s: 0, l: 0 });
  return l < 0.16
    ? `#${made.lerp(new Color(C.haze), 0.4).getHexString()}`
    : color;
};
const mix = (color: string, other: string, share: number) =>
  `#${new Color(color).lerp(new Color(other), share).getHexString()}`;
/** It keeps the color. A mix with white makes a grey from a dark blue. */
const lighter = (color: string, share = 0.45) => {
  const hsl = new Color(color).getHSL({ h: 0, s: 0, l: 0 }, SRGBColorSpace);
  const light = hsl.l + (1 - hsl.l) * share;
  return `#${new Color().setHSL(hsl.h, hsl.s, light, SRGBColorSpace).getHexString()}`;
};
const darker = (color: string, share = 0.28) => mix(color, C.ink, share);

const ring = (
  m: PaperModel,
  [radius, tube]: [number, number],
  color: string,
  at: Vec3,
  turn: Vec3 = NO_TURN,
  sides = 9,
) =>
  m.group(at, turn, (g) =>
    g.shape(new TorusGeometry(radius, tube, 4, sides), color),
  );

const disc = (
  m: PaperModel,
  radius: number,
  color: string,
  at: Vec3,
  sides = 8,
) =>
  m.group(at, NO_TURN, (g) =>
    g.shape(new CircleGeometry(radius, sides), color),
  );

const FUR: Record<Motif, { fur: string; ears: string }> = {
  cat: { fur: C.catFur, ears: C.catFur },
  bear: { fur: C.bearFur, ears: C.bearFur },
  capybara: { fur: C.capybaraFur, ears: C.capybaraNose },
  panda: { fur: C.white, ears: C.ink },
};

/** A flat face of an animal, cut from paper. */
function face(m: PaperModel, motif: Motif, radius: number, at: Vec3) {
  const { fur, ears } = FUR[motif];
  m.group(at, NO_TURN, (g) => {
    for (const s of [-1, 1]) {
      if (motif === "cat") {
        g.triangles(
          [
            [s * radius * 0.2, radius * 0.8, 0],
            [s * radius * 0.95, radius * 0.3, 0],
            [s * radius * 0.85, radius * 1.4, 0],
          ],
          ears,
        );
      } else {
        disc(g, radius * 0.36, ears, [s * radius * 0.75, radius * 0.75, 0], 7);
      }
      if (motif === "panda") {
        disc(
          g,
          radius * 0.27,
          C.ink,
          [s * radius * 0.4, radius * 0.1, 0.008],
          7,
        );
      }
      const eye = motif === "panda" ? C.white : C.ink;
      disc(g, radius * 0.12, eye, [s * radius * 0.4, radius * 0.12, 0.012], 6);
    }
    disc(g, radius, fur, [0, 0, 0.004], 10);
    if (motif === "capybara") {
      g.box([radius, radius * 0.95, 0.006], ears, [0, -radius * 0.55, 0.006]);
    } else {
      disc(g, radius * 0.42, lighter(fur, 0.55), [0, -radius * 0.38, 0.008], 8);
    }
    disc(g, radius * 0.14, C.ink, [0, -radius * 0.26, 0.012], 5);
  });
}

// --- Books -----------------------------------------------------------------

export const BOOK = { width: 0.48, height: 0.72, depth: 0.14 };
/** It leans back and shows its spine. */
export const BOOK_TURN: Vec3 = [-0.1, 0.34, 0];
export const BOOK_AT: Vec3 = [0, 0.01, 0.02];

/** The two covers, the spine, and the paper between them. */
function covers(
  m: PaperModel,
  [w, h, d]: Vec3,
  color: string,
  spine = darker(color, 0.15),
) {
  const thick = 0.016;
  for (const s of [-1, 1]) {
    m.box([w, h, thick], color, [0, h / 2, s * (d / 2 - thick / 2)]);
  }
  m.box([thick, h, d - thick], spine, [-w / 2 + thick / 2, h / 2, 0]);
  m.box([0.02, h, d * 0.6], spine, [-w / 2 - 0.006, h / 2, 0]);
  m.box([w - 0.045, h - 0.04, d - 2 * thick], C.page, [-0.006, h / 2, 0]);
  // The sheets, on the side that opens.
  for (const z of [-0.2, 0.2]) {
    m.box([0.004, h - 0.05, 0.006], C.line, [w / 2 - 0.027, h / 2, z * d]);
  }
}

/** One notebook of each color, one behind the other. */
const stack = (
  m: PaperModel,
  colors: string[],
  draw: (m: PaperModel, color: string) => void,
) => {
  const shown = colors.slice(0, 3).map(paper);
  const middle = (shown.length - 1) / 2;
  // The one in front comes last.
  shown.reverse().forEach((color, i) => {
    const from = shown.length - 1 - i;
    m.group(
      [(from - middle) * 0.1, from * 0.015, 0.07 - from * 0.085],
      [-0.1, 0.24, -(from - middle) * 0.05],
      (g) => draw(g, color),
    );
  });
};

const NOTE: Vec3 = [0.44, 0.62, 0.06];

/** What is on the front of a notebook: an animal, or a label. */
function front(m: PaperModel, motif: Motif | null, color: string, x = 0) {
  const z = NOTE[2] / 2 + 0.008;
  if (motif) {
    disc(m, 0.155, lighter(color, 0.7), [x, 0.33, z], 12);
    face(m, motif, 0.1, [x, 0.32, z + 0.004]);
    return;
  }
  m.box([0.26, 0.15, 0.008], C.paper, [x, 0.43, z]);
  for (const [y, long] of [
    [0.455, 0.18],
    [0.41, 0.12],
  ]) {
    m.box([long, 0.014, 0.006], darker(color, 0.5), [x, y, z + 0.004]);
  }
  m.box([0.26, 0.022, 0.006], darker(color, 0.3), [x, 0.12, z]);
}

const exerciseBook: Draw = (m, { colors, motif }) =>
  stack(m, colors, (g, color) => {
    const [w, h] = NOTE;
    g.box([w, h, 0.05], C.page, [0.004, h / 2, 0]);
    for (const s of [-1, 1]) {
      g.box([w, h + 0.01, 0.008], color, [0, h / 2, s * 0.029]);
    }
    // The strip of cloth over the back.
    g.box([0.07, h + 0.014, 0.072], darker(color, 0.4), [
      -w / 2 + 0.03,
      h / 2,
      0,
    ]);
    front(g, motif, color, 0.03);
  });

const spiralNotebook: Draw = (m, { colors, motif }) =>
  stack(m, colors, (g, color) => {
    const [w, h, d] = NOTE;
    g.box([w - 0.02, h - 0.02, d - 0.02], C.page, [0, h / 2, 0]);
    for (const s of [-1, 1]) {
      g.box([w, h, 0.01], color, [0, h / 2, s * (d / 2 - 0.005)]);
    }
    for (let i = 0; i < 8; i++) {
      const y = 0.07 + (i * (h - 0.14)) / 7;
      ring(g, [0.046, 0.009], DARK, [-w / 2, y, 0], [QUARTER, 0, 0], 6);
    }
    front(g, motif, color, 0.02);
  });

const leatherNotebook: Draw = (m, { colors, motif }) =>
  stack(m, colors, (g, color) => {
    const [w, h] = NOTE;
    covers(g, [w, h, 0.085], color);
    // The elastic band, and the ribbon under the paper.
    g.box([0.028, h + 0.006, 0.094], darker(color, 0.5), [
      w / 2 - 0.07,
      h / 2,
      0,
    ]);
    g.box([0.02, 0.05, 0.006], C.rose, [0.02, 0.012, 0.05]);
    if (motif) face(g, motif, 0.1, [-0.04, 0.33, 0.047]);
    else g.box([0.12, 0.05, 0.006], lighter(color, 0.25), [-0.04, 0.12, 0.044]);
  });

const binder: Draw = (m, { colors, motif }) =>
  stack(m, colors, (g, color) => {
    const [w, h] = NOTE;
    covers(g, [w, h, 0.1], color, lighter(color, 0.25));
    for (const y of [0.12, 0.31, 0.5]) {
      ring(g, [0.05, 0.011], METAL, [-w / 2 + 0.02, y, 0], TO_FRONT, 8);
    }
    // The sheets of different colors look out at the side.
    [C.rose, C.sun, C.leaf].forEach((tab, i) =>
      g.box([0.04, 0.1, 0.012], tab, [w / 2 + 0.005, 0.48 - i * 0.13, 0.01]),
    );
    g.group([0, 0, 0.022], NO_TURN, (s) => front(s, motif, color, 0.02));
  });

/** It stands like a tent. */
const planner: Draw = (m, { colors }) => {
  const color = paper(colors[0]);
  m.box([0.66, 0.025, 0.42], darker(color), [0, 0.013, 0]);
  m.group([0, 0.02, 0.18], [-0.38, 0, 0], (g) => {
    g.box([0.62, 0.48, 0.02], color, [0, 0.24, 0]);
    g.box([0.56, 0.42, 0.014], C.paper, [0, 0.23, 0.014]);
    g.box([0.56, 0.08, 0.008], C.rose, [0, 0.4, 0.022]);
    for (let i = 0; i < 15; i++) {
      g.box([0.07, 0.055, 0.006], i === 8 ? C.sun : C.sky, [
        -0.2 + (i % 5) * 0.1,
        0.31 - Math.floor(i / 5) * 0.085,
        0.022,
      ]);
    }
  });
  m.group([0, 0.02, -0.18], [0.38, 0, 0], (g) =>
    g.box([0.62, 0.48, 0.02], color, [0, 0.24, 0]),
  );
  for (let i = 0; i < 7; i++) {
    ring(
      m,
      [0.032, 0.007],
      DARK,
      [-0.24 + i * 0.08, 0.465, 0],
      [0, QUARTER, 0],
      6,
    );
  }
};

// --- Pens --------------------------------------------------------------------

/** A block of wood that holds one pen of each color. */
const inBlock = (
  m: PaperModel,
  colors: string[],
  draw: (m: PaperModel, color: string) => void,
) => {
  const shown = colors.slice(0, 4).map(paper);
  const count = shown.length;
  const step = 0.145;
  const long = 0.22 + (count - 1) * step;
  m.box([long, 0.13, 0.26], C.plank, [0, 0.065, 0]);
  m.box([long, 0.02, 0.27], C.wood, [0, 0.01, 0]);
  shown.forEach((color, i) => {
    const x = (i - (count - 1) / 2) * step;
    const lean = count === 1 ? -0.3 : -x * 0.55;
    m.tube([0.066, 0.066, 0.012], 8, darker(C.wood, 0.35), [x, 0.132, 0]);
    m.group([x, 0.09, 0], [-0.12, 0, lean], (g) => draw(g, color));
  });
};

const pens =
  (draw: (m: PaperModel, color: string) => void): Draw =>
  (m, { colors }) =>
    inBlock(m, colors, draw);

const clip = (m: PaperModel, color: string, y: number, radius: number) => {
  m.box([0.024, 0.19, 0.012], color, [0, y - 0.07, radius + 0.022]);
  m.box([0.024, 0.024, 0.034], color, [0, y + 0.015, radius + 0.008]);
};

const R = 0.052;

/** The writing end is in the block: the button and the clip show. */
const ballpoint = pens((m, color) => {
  m.tube([R, R, 0.32], 8, C.paper, [0, 0.16, 0]);
  m.tube([R + 0.004, R + 0.004, 0.03], 8, METAL, [0, 0.33, 0]);
  m.tube([R * 0.86, R, 0.24], 8, color, [0, 0.46, 0]);
  m.tube([0.024, 0.024, 0.075], 6, darker(color), [0, 0.61, 0]);
  clip(m, METAL, 0.53, R - 0.004);
});

/** The tip is up, so that the color of the ink shows. */
const gelPen = pens((m, color) => {
  m.tube([R, R, 0.3], 8, lighter(color, 0.72), [0, 0.15, 0]);
  m.box([0.03, 0.26, 0.012], color, [0, 0.16, R]);
  m.tube([R + 0.006, R + 0.006, 0.17], 8, color, [0, 0.37, 0]);
  for (let i = 0; i < 3; i++) {
    m.tube([R + 0.012, R + 0.012, 0.014], 8, darker(color), [
      0,
      0.325 + i * 0.045,
      0,
    ]);
  }
  m.tube([0.016, R, 0.11], 8, METAL, [0, 0.51, 0]);
  m.cone([0.013, 0.045], 5, color, [0, 0.585, 0]);
});

const fountainPen = pens((m, color) => {
  m.tube([R + 0.006, R, 0.33], 8, color, [0, 0.165, 0]);
  m.tube([R + 0.012, R + 0.012, 0.028], 8, C.sun, [0, 0.34, 0]);
  m.tube([0.036, 0.046, 0.12], 8, DARK, [0, 0.41, 0]);
  // The nib, with its slit.
  m.triangles(
    [
      [-0.044, 0.47, 0.012],
      [0.044, 0.47, 0.012],
      [0.05, 0.54, 0.02],
      [-0.044, 0.47, 0.012],
      [0.05, 0.54, 0.02],
      [-0.05, 0.54, 0.02],
      [-0.05, 0.54, 0.02],
      [0.05, 0.54, 0.02],
      [0, 0.67, 0.01],
    ],
    C.sun,
  );
  m.box([0.008, 0.09, 0.008], DARK, [0, 0.59, 0.02]);
  m.box([0.03, 0.09, 0.03], DARK, [0, 0.5, -0.012]);
});

/** A tip at both ends. */
const highlighter = pens((m, color) => {
  m.box([0.115, 0.24, 0.085], lighter(color, 0.55), [0, 0.12, 0]);
  m.box([0.121, 0.05, 0.091], C.white, [0, 0.2, 0]);
  m.box([0.125, 0.17, 0.095], color, [0, 0.325, 0]);
  m.tube([0.035, 0.05, 0.06], 6, DARK, [0, 0.44, 0]);
  m.box([0.05, 0.05, 0.03], color, [0, 0.485, 0], [0, 0, 0.5]);
});

const marker = pens((m, color) => {
  m.tube([0.068, 0.068, 0.36], 9, C.white, [0, 0.18, 0]);
  m.tube([0.071, 0.071, 0.13], 9, color, [0, 0.2, 0]);
  m.tube([0.066, 0.076, 0.2], 9, color, [0, 0.46, 0]);
  m.tube([0.045, 0.066, 0.025], 9, darker(color), [0, 0.572, 0]);
  clip(m, darker(color), 0.52, 0.07);
});

const woodPencil = pens((m, color) => {
  pencil(m, [0, 0, 0], 0.47, color, 0.056);
  for (const angle of [0, 2.09, 4.19]) {
    m.box(
      [0.018, 0.47, 0.012],
      C.sun,
      [Math.sin(angle) * 0.05, 0.235, Math.cos(angle) * 0.05],
      [0, angle, 0],
    );
  }
});

const mechanicalPencil = pens((m, color) => {
  m.tube([R, R, 0.31], 8, color, [0, 0.155, 0]);
  m.tube([R + 0.006, R + 0.006, 0.15], 8, darker(color, 0.5), [0, 0.36, 0]);
  for (let i = 0; i < 4; i++) {
    m.tube([R + 0.011, R + 0.011, 0.012], 8, METAL, [0, 0.31 + i * 0.034, 0]);
  }
  m.tube([0.014, R, 0.12], 8, METAL, [0, 0.495, 0]);
  m.box([0.011, 0.07, 0.011], C.ink, [0, 0.58, 0]);
});

/** A box that is open at the top, with a window for a label. */
const openBox = (m: PaperModel, color: string, height: number) => {
  m.box([0.62, height, 0.02], color, [0, height / 2, 0.13]);
  m.box([0.62, height + 0.12, 0.02], darker(color, 0.12), [
    0,
    (height + 0.12) / 2,
    -0.13,
  ]);
  for (const s of [-1, 1]) {
    m.box([0.02, height, 0.26], darker(color, 0.2), [s * 0.31, height / 2, 0]);
  }
  m.box([0.58, 0.02, 0.24], C.line, [0, 0.01, 0]);
  m.box([0.34, height * 0.42, 0.008], C.white, [0, height * 0.5, 0.142]);
};

const feltPens: Draw = (m, { colors }) => {
  const color = paper(colors[0]);
  openBox(m, color, 0.3);
  RAINBOW.slice(0, 6).forEach((ink, i) => {
    m.box([0.036, 0.09, 0.006], ink, [-0.12 + i * 0.048, 0.15, 0.148]);
  });
  for (let i = 0; i < 12; i++) {
    const row = i % 2;
    const ink = RAINBOW[(i * 3) % RAINBOW.length];
    const x = -0.25 + i * 0.0455;
    const z = row ? 0.055 : -0.055;
    const y = row ? 0 : 0.07;
    m.tube([0.031, 0.031, 0.36], 6, C.white, [x, 0.2 + y, z]);
    m.tube([0.03, 0.036, 0.15], 6, ink, [x, 0.42 + y, z]);
  }
};

const crayons: Draw = (m, { colors }) => {
  openBox(m, paper(colors[0]), 0.3);
  disc(m, 0.05, C.sun, [-0.09, 0.15, 0.148]);
  disc(m, 0.05, C.rose, [0, 0.15, 0.149]);
  disc(m, 0.05, C.leaf, [0.09, 0.15, 0.148]);
  for (let i = 0; i < 9; i++) {
    const row = i % 2;
    const wax = RAINBOW[(i * 3 + 1) % RAINBOW.length];
    const x = -0.24 + i * 0.06;
    const z = row ? 0.05 : -0.05;
    const y = row ? 0 : 0.08;
    m.tube([0.042, 0.042, 0.4], 7, wax, [x, 0.22 + y, z]);
    m.tube([0.045, 0.045, 0.05], 7, lighter(wax, 0.6), [x, 0.36 + y, z]);
    m.tube([0.014, 0.036, 0.075], 7, darker(wax, 0.1), [x, 0.455 + y, z]);
  }
};

const colorPencils: Draw = (m, { colors }) => {
  openBox(m, paper(colors[0]), 0.28);
  RAINBOW.slice(0, 5).forEach((lead, i) => {
    m.box(
      [0.02, 0.08, 0.006],
      lead,
      [-0.1 + i * 0.05, 0.14, 0.148],
      [0, 0, 0.4],
    );
  });
  for (let i = 0; i < 11; i++) {
    const row = i % 2;
    const lead = RAINBOW[(i * 3 + 2) % RAINBOW.length];
    const at: Vec3 = [-0.25 + i * 0.05, row ? 0 : 0.08, row ? 0.055 : -0.055];
    m.group(at, NO_TURN, (g) => {
      g.tube([0.03, 0.03, 0.42], 6, lead, [0, 0.23, 0]);
      g.tube([0.011, 0.03, 0.07], 6, C.wood, [0, 0.475, 0]);
      g.cone([0.012, 0.035], 6, darker(lead, 0.1), [0, 0.525, 0]);
    });
  }
};

/** Tubes of ink in a box, one color of the shop after the other. */
const ink: Draw = (m, { colors }) => {
  openBox(m, C.sky, 0.24);
  const inks = colors.map(paper);
  m.triangles(
    [
      [-0.035, 0.12, 0.149],
      [0.035, 0.12, 0.149],
      [0, 0.18, 0.149],
    ],
    inks[0],
  );
  disc(m, 0.036, inks[0], [0, 0.105, 0.15]);
  for (let i = 0; i < 6; i++) {
    const color = inks[i % inks.length];
    const x = -0.225 + i * 0.09;
    m.tube([0.036, 0.036, 0.34], 7, color, [x, 0.2, 0]);
    m.tube([0.038, 0.038, 0.07], 7, lighter(color, 0.75), [x, 0.4, 0]);
    m.tube([0.018, 0.03, 0.04], 7, C.white, [x, 0.455, 0]);
  }
};

/** Two flat cases. The leads show in the window. */
const leads: Draw = (m, { colors }) => {
  const color = paper(colors[0]);
  const one = (at: Vec3, turn: Vec3) =>
    m.group(at, turn, (g) => {
      g.box([0.2, 0.42, 0.075], color, [0, 0.21, 0]);
      g.box([0.14, 0.24, 0.01], C.paper, [0, 0.22, 0.04]);
      for (let i = 0; i < 5; i++) {
        g.box([0.011, 0.2, 0.008], C.ink, [-0.048 + i * 0.024, 0.22, 0.046]);
      }
      g.box([0.17, 0.1, 0.065], lighter(color, 0.6), [0, 0.47, 0]);
      g.box([0.09, 0.04, 0.05], C.ink, [0, 0.53, 0]);
    });
  one([-0.13, 0.02, -0.02], [-0.12, 0.3, 0.06]);
  one([0.15, 0.02, 0.05], [-0.12, 0.3, -0.12]);
};

// --- Tools ---------------------------------------------------------------------

const scissors: Draw = (m, { colors }) => {
  const [first, second = first] = colors.map(paper);
  m.box([0.5, 0.05, 0.2], C.plank, [0, 0.025, 0]);
  for (const s of [-1, 1] as const) {
    const color = s < 0 ? first : second;
    m.group([0, 0.42, s * 0.014], [0, 0, s * 0.2], (g) => {
      // The blade goes up, the handle down to the other side.
      g.triangles(
        [
          [-0.042, -0.06, 0.008],
          [0.042, -0.06, 0.008],
          [s * 0.036, 0.43, 0.008],
          [-0.042, -0.06, -0.008],
          [0.042, -0.06, -0.008],
          [s * 0.036, 0.43, -0.008],
          [-s * 0.042, -0.06, 0.008],
          [-s * 0.042, -0.06, -0.008],
          [s * 0.036, 0.43, 0],
        ],
        s < 0 ? METAL : lighter(METAL, 0.4),
      );
      g.box([0.062, 0.12, 0.04], color, [0, -0.1, 0]);
      ring(g, [0.092, 0.028], color, [s * 0.03, -0.25, 0], NO_TURN, 10);
    });
  }
  m.tube([0.026, 0.026, 0.06], 8, C.sun, [0, 0.42, 0], TO_FRONT);
};

const calculator: Draw = (m, { colors }) => {
  const color = paper(colors[0]);
  m.box([0.3, 0.3, 0.02], darker(color), [0, 0.14, -0.14], [0.35, 0, 0]);
  m.group([0, 0, 0.06], [-0.26, 0.12, 0], (g) => {
    g.box([0.44, 0.76, 0.07], color, [0, 0.38, 0]);
    g.box([0.38, 0.17, 0.012], METAL, [0, 0.63, 0.036]);
    g.box([0.33, 0.12, 0.012], C.mint, [0, 0.63, 0.042]);
    for (const [x, long] of [
      [0.05, 0.05],
      [0.11, 0.03],
    ]) {
      g.box([long, 0.05, 0.006], C.ink, [x, 0.62, 0.05]);
    }
    for (let i = 0; i < 20; i++) {
      const [col, row] = [i % 4, Math.floor(i / 4)];
      const key =
        i === 0 ? C.orange : i === 19 ? C.blue : row === 0 ? METAL : C.paper;
      g.box([0.072, 0.062, 0.03], key, [
        -0.141 + col * 0.094,
        0.48 - row * 0.095,
        0.042,
      ]);
    }
  });
};

/** Rulers of different lengths, and a triangle behind them. */
const ruler: Draw = (m, { colors }) => {
  m.box([0.62, 0.1, 0.22], C.plank, [0, 0.05, 0]);
  const glass = mix(paper(colors[0]), C.blueLight, 0.4);
  const one =
    (long: number, wide: number, color: string) => (g: PaperModel) => {
      g.box([wide, long, 0.022], color, [0, long / 2, 0]);
      g.box([wide * 0.2, long, 0.026], lighter(color, 0.6), [
        wide * 0.4,
        long / 2,
        0,
      ]);
      const marks = Math.floor(long / 0.045);
      for (let i = 1; i < marks; i++) {
        const size = i % 5 ? 0.03 : 0.052;
        g.box([size, 0.009, 0.006], C.ink, [
          wide / 2 - size / 2,
          i * 0.045,
          0.016,
        ]);
      }
    };
  m.group([-0.14, 0.05, 0.03], [-0.12, 0.1, 0.12], one(0.68, 0.13, glass));
  m.group([0.06, 0.05, 0.05], [-0.12, 0.1, -0.1], one(0.5, 0.12, C.sun));
  // The set square.
  m.group([0.13, 0.08, -0.06], [-0.1, 0, 0], (g) => {
    const side = (a: Vec3, long: number, turn: number) =>
      g.box([long, 0.05, 0.02], C.rose, a, [0, 0, turn]);
    side([0, 0.025, 0], 0.4, 0);
    side([0.175, 0.24, 0], 0.48, QUARTER);
    side([-0.01, 0.24, 0], 0.6, 0.86);
  });
};

const sharpener: Draw = (m, { colors }) => {
  const [first, second = C.sun] = colors.map(paper);
  m.group([-0.1, 0, 0], [0, 0.35, 0], (g) => {
    g.box([0.36, 0.26, 0.26], first, [0, 0.13, 0]);
    g.box([0.38, 0.045, 0.28], darker(first), [0, 0.023, 0]);
    // The blade and its screw.
    g.box([0.26, 0.014, 0.12], METAL, [0, 0.27, 0.02], [0.12, 0, 0]);
    g.tube([0.03, 0.03, 0.02], 6, DARK, [0, 0.285, 0.02]);
    for (const [x, radius] of [
      [-0.09, 0.066],
      [0.09, 0.048],
    ]) {
      g.tube([radius, radius, 0.01], 9, C.ink, [x, 0.14, 0.13], TO_FRONT);
    }
  });
  // The pencil that comes next, and what fell off.
  m.group([0.24, 0.02, 0.02], [-0.1, 0, -0.16], (g) =>
    pencil(g, [0, 0, 0], 0.42, second, 0.05),
  );
  for (const [x, z, turn] of [
    [0.1, 0.19, 0.4],
    [0.19, 0.2, 2],
  ]) {
    m.group([x, 0.012, z], [0, turn, 0], (g) =>
      g.triangles(
        [
          [0, 0, 0],
          [0.07, 0.02, 0.02],
          [0.03, 0.03, -0.05],
        ],
        C.butter,
      ),
    );
  }
};

const compass: Draw = (m, { colors }) => {
  const color = paper(colors[0]);
  m.box([0.56, 0.02, 0.36], C.paper, [0, 0.01, 0]);
  ring(m, [0.15, 0.006], C.blue, [0.02, 0.022, 0], [QUARTER, 0, 0], 16);
  m.group([0, 0.74, 0], NO_TURN, (g) => {
    g.tube([0.024, 0.03, 0.1], 7, METAL, [0, 0.05, 0]);
    g.tube([0.062, 0.062, 0.07], 9, color, [0, -0.02, 0], TO_FRONT);
    g.tube([0.03, 0.03, 0.08], 8, C.sun, [0, -0.02, 0], TO_FRONT);
    g.group([0, -0.02, 0], [0, 0, -0.27], (leg) => {
      leg.box([0.056, 0.44, 0.045], color, [0, -0.24, 0]);
      leg.box([0.03, 0.14, 0.03], METAL, [0, -0.52, 0]);
      leg.cone([0.014, 0.12], 5, DARK, [0, -0.64, 0], [Math.PI, 0, 0]);
    });
    g.group([0, -0.02, 0], [0, 0, 0.27], (leg) => {
      leg.box([0.056, 0.4, 0.045], color, [0, -0.22, 0]);
      leg.box([0.09, 0.05, 0.08], darker(color), [0.02, -0.43, 0]);
      leg.group([0.035, -0.3, 0.02], [Math.PI, 0, 0], (g2) =>
        pencil(g2, [0, 0, 0], 0.31, C.sun, 0.033),
      );
    });
  });
};

const glue: Draw = (m, { colors }) => {
  const color = paper(colors[0]);
  const x = -0.1;
  m.tube([0.115, 0.115, 0.07], 10, darker(color, 0.4), [x, 0.035, 0]);
  m.tube([0.108, 0.108, 0.36], 10, color, [x, 0.25, 0]);
  m.tube([0.113, 0.113, 0.15], 10, C.white, [x, 0.25, 0]);
  m.tube([0.117, 0.117, 0.03], 10, C.rose, [x, 0.25, 0]);
  m.tube([0.09, 0.09, 0.05], 10, METAL, [x, 0.455, 0]);
  m.tube([0.076, 0.08, 0.13], 10, C.paper, [x, 0.54, 0], [0, 0, 0.05]);
  // Its cap is beside it.
  m.tube([0.112, 0.118, 0.2], 10, darker(color, 0.12), [0.19, 0.1, 0.06]);
  m.tube([0.085, 0.112, 0.025], 10, color, [0.19, 0.21, 0.06]);
};

const tape: Draw = (m, { colors }) => {
  const [first, second = C.rose, third = C.sun] = colors.map(paper);
  const roll = (
    radius: number,
    wide: number,
    color: string,
    at: Vec3,
    turn: Vec3,
  ) =>
    m.group(at, turn, (g) => {
      ring(
        g,
        [radius * 0.78, radius * 0.26],
        color,
        [0, 0, wide * 0.25],
        NO_TURN,
        12,
      );
      ring(
        g,
        [radius * 0.78, radius * 0.26],
        color,
        [0, 0, -wide * 0.25],
        NO_TURN,
        12,
      );
      ring(
        g,
        [radius * 0.55, radius * 0.1],
        C.butter,
        [0, 0, wide * 0.28],
        NO_TURN,
        12,
      );
    });
  roll(0.24, 0.16, first, [-0.1, 0.25, -0.04], [-0.1, 0.4, 0]);
  roll(0.13, 0.1, second, [0.2, 0.14, 0.09], [-0.1, 0.1, 0]);
  roll(0.12, 0.1, third, [0.22, 0.13, -0.13], [0, -0.3, 0]);
};

/** A new one on its side, and one that leans on it. */
const eraser: Draw = (m, { colors }) => {
  const color = paper(colors[0]);
  const one = (at: Vec3, turn: Vec3) =>
    m.group(at, turn, (g) => {
      g.box([0.44, 0.17, 0.24], C.white, [0, 0.085, 0]);
      g.box([0.3, 0.184, 0.254], color, [-0.075, 0.085, 0]);
      g.box([0.05, 0.188, 0.258], C.white, [-0.04, 0.085, 0]);
      g.box([0.03, 0.188, 0.258], C.ink, [0.045, 0.085, 0]);
    });
  one([-0.02, 0.005, 0.02], [0, 0.2, 0]);
  one([0.02, 0.19, -0.02], [0, -0.28, 0]);
};

/** Flat rounded bodies with a small wheel, one of each color. */
const correctionTape: Draw = (m, { colors }) => {
  const shown = colors.slice(0, 3).map(paper);
  const middle = (shown.length - 1) / 2;
  m.box([0.7, 0.05, 0.3], C.plank, [0, 0.025, 0]);
  shown.forEach((color, i) => {
    const at: Vec3 = [
      (i - middle) * 0.22,
      0.05,
      0.02 - Math.abs(i - middle) * 0.03,
    ];
    m.group(at, [-0.14, 0, -(i - middle) * 0.1], (g) => {
      g.tube([0.115, 0.115, 0.08], 12, color, [0, 0.12, 0], TO_FRONT);
      g.box([0.15, 0.24, 0.078], color, [0, 0.24, 0]);
      g.box([0.1, 0.12, 0.07], lighter(color, 0.35), [0, 0.41, 0]);
      g.tube([0.07, 0.07, 0.09], 10, C.white, [0, 0.13, 0], TO_FRONT);
      g.tube([0.03, 0.03, 0.1], 6, darker(color, 0.4), [0, 0.13, 0], TO_FRONT);
      g.box([0.045, 0.1, 0.05], METAL, [0, 0.51, 0]);
      g.box([0.05, 0.03, 0.056], C.white, [0, 0.57, 0]);
    });
  });
};

const stickyNotes: Draw = (m, { colors }) => {
  const pad = (color: string, at: Vec3, turn: Vec3) =>
    m.group(at, turn, (g) => {
      g.box([0.32, 0.29, 0.07], darker(color, 0.1), [0, 0.145, 0]);
      g.box([0.32, 0.31, 0.01], color, [0, 0.155, 0.04]);
      // The corner of the first sheet folds up.
      g.triangles(
        [
          [0.16, 0, 0.046],
          [0.05, 0, 0.046],
          [0.13, 0.03, 0.11],
          [0.16, 0, 0.046],
          [0.13, 0.03, 0.11],
          [0.16, 0.11, 0.046],
        ],
        lighter(color, 0.5),
      );
      for (const y of [0.23, 0.18, 0.13]) {
        g.box([0.2, 0.012, 0.006], darker(color, 0.45), [-0.01, y, 0.047]);
      }
    });
  pad(C.mint, [0.02, 0.27, -0.1], [-0.1, 0, 0.06]);
  pad(C.butter, [0.02, 0, -0.1], [-0.05, 0, 0]);
  pad(paper(colors[0]), [-0.17, 0, 0.06], [-0.16, 0.2, 0.04]);
  pad(C.pink, [0.19, 0, 0.07], [-0.16, -0.2, -0.05]);
};

const craftPaper: Draw = (m, { colors }) => {
  const sheets = [C.rose, C.orange, C.sun, C.leaf, C.blueLight, C.blue, C.pink];
  sheets.forEach((color, i) =>
    m.group([0, 0.03, -0.1 + i * 0.022], [-0.1, 0, 0.4 - i * 0.133], (g) =>
      g.box([0.3, 0.6, 0.012], color, [0, 0.34, 0]),
    ),
  );
  m.box([0.42, 0.2, 0.05], paper(colors[0]), [0, 0.1, 0.1], [-0.1, 0, 0]);
  m.box([0.26, 0.08, 0.01], C.white, [0, 0.11, 0.128], [-0.1, 0, 0]);
  m.box([0.4, 0.04, 0.26], C.plank, [0, 0.02, 0]);
};

/** A pad on its back edge, with a first drawing. */
const sketchPad: Draw = (m, { colors }) => {
  const color = paper(colors[0]);
  m.group([0, 0, -0.02], [-0.16, 0.14, 0], (g) => {
    g.box([0.6, 0.7, 0.02], darker(color), [0, 0.35, -0.035]);
    g.box([0.58, 0.67, 0.05], C.page, [0, 0.345, 0]);
    g.box([0.58, 0.67, 0.006], C.white, [0, 0.345, 0.028]);
    g.box([0.62, 0.1, 0.085], color, [0, 0.67, 0]);
    disc(g, 0.05, C.sun, [0.16, 0.5, 0.034], 9);
    g.triangles(
      [
        [-0.24, 0.2, 0.034],
        [0.12, 0.2, 0.034],
        [-0.06, 0.46, 0.034],
      ],
      C.blueLight,
    );
    g.triangles(
      [
        [-0.02, 0.2, 0.038],
        [0.25, 0.2, 0.038],
        [0.13, 0.38, 0.038],
      ],
      C.leaf,
    );
    for (const [y, long] of [
      [0.14, 0.44],
      [0.09, 0.3],
    ]) {
      g.box([long, 0.012, 0.006], C.line, [0, y, 0.032]);
    }
  });
  m.group([0.24, 0, 0.17], [-0.35, 0, -0.1], (g) =>
    pencil(g, [0, 0, 0], 0.32, C.sun, 0.032),
  );
};

const clay: Draw = (m, { colors }) => {
  const sticks = [C.rose, C.orange, C.sun, C.leaf, C.blueLight, C.white];
  m.box([0.64, 0.05, 0.28], paper(colors[0]), [0, 0.025, -0.06]);
  m.box([0.64, 0.3, 0.03], paper(colors[0]), [0, 0.18, -0.19]);
  sticks.forEach((color, i) => {
    const x = -0.25 + i * 0.1;
    m.group([x, 0.05, -0.08], [-0.14, 0, 0], (g) => {
      g.box([0.086, 0.42, 0.1], color, [0, 0.21, 0]);
      g.box([0.016, 0.42, 0.012], darker(color, 0.14), [0, 0.21, 0.05]);
    });
  });
  // A snail that somebody made.
  m.group([0.04, 0, 0.17], [0, 0.2, 0], (g) => {
    g.box([0.24, 0.05, 0.08], C.sun, [0, 0.025, 0]);
    g.box([0.05, 0.1, 0.06], C.sun, [0.1, 0.075, 0]);
    g.tube([0.075, 0.075, 0.075], 9, C.rose, [-0.03, 0.11, 0], TO_FRONT);
    g.tube([0.04, 0.04, 0.085], 7, C.pink, [-0.03, 0.11, 0], TO_FRONT);
    g.box([0.012, 0.06, 0.012], C.ink, [0.085, 0.15, 0.015]);
    g.box([0.012, 0.06, 0.012], C.ink, [0.115, 0.15, -0.015]);
  });
};

const paintPots: Draw = (m, { colors }) => {
  const pot = (color: string, at: Vec3) => {
    m.tube([0.074, 0.066, 0.17], 8, lighter(color, 0.15), [
      at[0],
      at[1] + 0.085,
      at[2],
    ]);
    m.tube([0.08, 0.08, 0.055], 8, C.white, [at[0], at[1] + 0.19, at[2]]);
    m.tube([0.05, 0.05, 0.01], 8, color, [at[0], at[1] + 0.222, at[2]]);
  };
  m.box([0.7, 0.2, 0.2], paper(colors[0]), [0, 0.1, -0.11]);
  m.box([0.7, 0.07, 0.2], darker(paper(colors[0])), [0, 0.035, 0.09]);
  const back = [C.ink, C.rose, C.orange, C.sun];
  const front = [C.leaf, C.blueLight, C.blue, C.pink];
  back.forEach((color, i) => pot(color, [-0.255 + i * 0.17, 0.2, -0.11]));
  front.forEach((color, i) => pot(color, [-0.255 + i * 0.17, 0.07, 0.09]));
};

/** An open tin of small dry paints, with a brush. */
const paintPan: Draw = (m, { colors }) => {
  const color = paper(colors[0]);
  m.group([0, 0, 0.02], [-0.32, 0, 0], (g) => {
    g.box([0.72, 0.44, 0.05], color, [0, 0.22, 0]);
    g.box([0.66, 0.38, 0.012], C.white, [0, 0.22, 0.026]);
    for (let i = 0; i < 18; i++) {
      g.box(
        [0.085, 0.1, 0.02],
        RAINBOW[(i * 5 + Math.floor(i / 6)) % RAINBOW.length],
        [-0.265 + (i % 6) * 0.106, 0.34 - Math.floor(i / 6) * 0.12, 0.036],
      );
    }
  });
  m.group([-0.3, 0, 0.17], [-0.24, 0, -0.95], (g) => {
    g.tube([0.02, 0.013, 0.42], 6, C.wood, [0, 0.22, 0]);
    g.tube([0.026, 0.022, 0.07], 6, METAL, [0, 0.46, 0]);
    g.cone([0.028, 0.1], 6, C.blue, [0, 0.54, 0]);
  });
};

const paintTube: Draw = (m, { colors }) => {
  const given = colors.map(paper);
  const inks = [...given, C.rose, C.sun, C.blue].slice(0, 3);
  m.box([0.66, 0.05, 0.3], C.plank, [0, 0.025, 0]);
  inks.forEach((color, i) =>
    m.group(
      [-0.21 + i * 0.21, 0.05, i === 1 ? 0.04 : -0.02],
      [-0.12, 0, 0.08 - i * 0.08],
      (g) => {
        g.tube([0.045, 0.055, 0.09], 7, DARK, [0, 0.045, 0]);
        g.tube([0.085, 0.045, 0.06], 8, METAL, [0, 0.12, 0]);
        g.tube([0.08, 0.085, 0.2], 8, C.paper, [0, 0.25, 0]);
        g.tube([0.083, 0.088, 0.1], 8, color, [0, 0.25, 0]);
        // The end is flat and folded.
        g.box([0.17, 0.12, 0.06], C.paper, [0, 0.39, 0]);
        g.box([0.18, 0.05, 0.03], METAL, [0, 0.47, 0]);
      },
    ),
  );
};

/** Brushes in a jar. */
const brush: Draw = (m, { colors }) => {
  m.tube([0.17, 0.15, 0.3], 9, C.sky, [0, 0.15, 0]);
  m.tube([0.178, 0.178, 0.03], 9, C.white, [0, 0.3, 0]);
  const wood = paper(colors[0]);
  [C.rose, C.sun, C.blue, C.leaf].forEach((color, i) => {
    const x = -0.09 + i * 0.06;
    m.group([x, 0.12, i % 2 ? 0.05 : -0.04], [0, 0, -x * 2.4], (g) => {
      g.tube([0.02, 0.014, 0.42], 6, wood, [0, 0.21, 0]);
      g.tube([0.034, 0.024, 0.09], 7, METAL, [0, 0.46, 0]);
      g.tube([0.042, 0.034, 0.07], 7, C.butter, [0, 0.54, 0]);
      g.cone([0.042, 0.1], 7, color, [0, 0.62, 0]);
    });
  });
};

/** A small painting on an easel. */
const canvas: Draw = (m, { colors }) => {
  for (const s of [-1, 1]) {
    m.box(
      [0.036, 0.84, 0.036],
      C.wood,
      [s * 0.17, 0.415, 0.06],
      [-0.14, 0, s * 0.13],
    );
  }
  m.box([0.036, 0.74, 0.036], C.wood, [0, 0.38, -0.13], [0.22, 0, 0]);
  m.box([0.56, 0.036, 0.08], C.plank, [0, 0.2, 0.12]);
  m.group([0, 0.22, 0.11], [-0.14, 0, 0], (g) => {
    g.box([0.6, 0.44, 0.035], C.white, [0, 0.22, 0]);
    g.box([0.54, 0.38, 0.006], C.sky, [0, 0.22, 0.02]);
    disc(g, 0.055, C.sun, [0.15, 0.32, 0.026], 9);
    g.triangles(
      [
        [-0.27, 0.03, 0.026],
        [0.1, 0.03, 0.026],
        [-0.1, 0.27, 0.026],
      ],
      C.leafDark,
    );
    g.triangles(
      [
        [-0.05, 0.03, 0.03],
        [0.27, 0.03, 0.03],
        [0.13, 0.2, 0.03],
      ],
      paper(colors[0]),
    );
  });
};

const stapler: Draw = (m, { colors, motif }) => {
  const color = paper(colors[0]);
  m.group([0, 0, 0], [0, 0.35, 0], (g) => {
    g.box([0.62, 0.055, 0.19], DARK, [0, 0.028, 0]);
    g.box([0.12, 0.02, 0.1], METAL, [0.22, 0.062, 0]);
    g.box([0.15, 0.17, 0.17], DARK, [-0.23, 0.12, 0]);
    g.group([-0.25, 0.16, 0], [0, 0, 0.2], (arm) => {
      arm.box([0.56, 0.04, 0.11], METAL, [0.27, -0.005, 0]);
      arm.box([0.6, 0.12, 0.18], color, [0.28, 0.075, 0]);
      arm.box([0.5, 0.04, 0.14], color, [0.27, 0.15, 0]);
      if (!motif) return;
      // The animal looks from the front of the arm.
      const { ears } = FUR[motif];
      for (const s of [-1, 1]) {
        arm.tube(
          [0.042, 0.042, 0.04],
          7,
          ears,
          [0.46, 0.2, s * 0.07],
          [0, 0, QUARTER],
        );
        arm.box([0.012, 0.05, 0.045], C.ink, [0.585, 0.09, s * 0.045]);
        arm.box([0.05, 0.05, 0.012], C.ink, [0.5, 0.1, s * 0.092]);
      }
    });
  });
};

const clips: Draw = (m, { colors }) => {
  const one = (color: string, size: number, at: Vec3, turn: Vec3) =>
    m.group(
      at,
      turn,
      (g) => {
        const back = 0.11;
        for (const s of [-1, 1] as const) {
          g.box(
            [0.3, 0.2, 0.014],
            color,
            [0, 0.1, s * back * 0.5],
            [s * -0.5, 0, 0],
          );
          // The wire handle stands up.
          for (const x of [-0.055, 0.055]) {
            g.box(
              [0.015, 0.2, 0.015],
              METAL,
              [x, 0.27, s * 0.03],
              [s * 0.18, 0, 0],
            );
          }
          ring(g, [0.055, 0.0085], METAL, [0, 0.36, s * 0.046], NO_TURN, 8);
        }
        g.box([0.3, 0.016, 0.21], darker(color, 0.4), [0, 0.01, 0]);
      },
      size,
    );
  const [first, second = C.rose, third = C.blue] = colors.map(paper);
  one(first, 1, [-0.14, 0, -0.04], [0, 0.25, 0]);
  one(second, 0.72, [0.2, 0, 0.07], [0, -0.2, 0]);
  one(third, 0.6, [0.17, 0, -0.14], [0, 0.1, 0]);
};

// --- Bags and presents -----------------------------------------------------------

const backpack: Draw = (m, { colors }) => {
  const [color, second, third] = colors.map(paper);
  const trim = darker(color, 0.4);
  const light = lighter(color, 0.22);
  m.group([0, 0, -0.02], [0, 0.22, 0], (g) => {
    g.box([0.5, 0.5, 0.24], color, [0, 0.27, 0]);
    g.tube([0.25, 0.25, 0.24], 12, color, [0, 0.51, 0], TO_FRONT);
    g.box([0.52, 0.05, 0.25], trim, [0, 0.03, 0]);
    // The seam of the zip, and the small pocket.
    ring(g, [0.22, 0.011], trim, [0, 0.5, 0.122], NO_TURN, 12);
    g.box([0.4, 0.24, 0.07], light, [0, 0.19, 0.145]);
    g.box([0.4, 0.018, 0.076], trim, [0, 0.265, 0.146]);
    g.box([0.024, 0.06, 0.02], C.sun, [0.13, 0.235, 0.19]);
    ring(g, [0.055, 0.014], trim, [0, 0.79, -0.02], NO_TURN, 8);
    for (const s of [-1, 1]) {
      g.box([0.06, 0.24, 0.13], light, [s * 0.265, 0.17, 0]);
      g.box([0.055, 0.5, 0.03], trim, [s * 0.15, 0.36, -0.135]);
    }
    // A small mark of cloth for each other color that it has.
    [second, third].forEach((other, i) => {
      if (other)
        g.box([0.07, 0.07, 0.01], other, [-0.12 + i * 0.09, 0.16, 0.184]);
    });
  });
};

const pencilCase: Draw = (m, { colors, motif }) => {
  const color = paper(colors[0]);
  m.group([0, 0, 0], [0, 0.2, 0], (g) => {
    g.box([0.66, 0.24, 0.2], color, [0, 0.13, 0]);
    g.tube([0.1, 0.1, 0.66], 8, color, [0, 0.25, 0], [0, 0, QUARTER]);
    g.box([0.6, 0.016, 0.03], darker(color, 0.45), [0, 0.352, 0]);
    g.box([0.09, 0.03, 0.03], C.sun, [0.27, 0.36, 0.03], [0, 0.5, 0]);
    if (motif) face(g, motif, 0.09, [0, 0.16, 0.104]);
    else g.box([0.66, 0.05, 0.206], lighter(color, 0.5), [0, 0.13, 0]);
    pencil(g, [-0.16, 0.24, -0.03], 0.22, C.sun, 0.035);
    pencil(g, [-0.06, 0.24, -0.03], 0.16, C.rose, 0.035);
  });
};

const bottle: Draw = (m, { colors, motif }) => {
  const color = paper(colors[0]);
  m.tube([0.15, 0.14, 0.5], 10, color, [0, 0.25, 0]);
  m.tube([0.1, 0.15, 0.06], 10, lighter(color, 0.3), [0, 0.53, 0]);
  m.tube([0.11, 0.11, 0.12], 10, C.white, [0, 0.62, 0]);
  m.tube([0.156, 0.154, 0.05], 10, lighter(color, 0.55), [0, 0.42, 0]);
  ring(m, [0.065, 0.015], darker(color, 0.4), [0, 0.72, 0], NO_TURN, 8);
  if (motif) face(m, motif, 0.08, [0, 0.22, 0.152]);
};

const mug: Draw = (m, { colors, motif }) => {
  const color = paper(colors[0]);
  m.tube([0.21, 0.18, 0.4], 11, color, [-0.04, 0.2, 0]);
  m.tube([0.216, 0.216, 0.03], 11, lighter(color, 0.6), [-0.04, 0.395, 0]);
  m.tube([0.18, 0.18, 0.01], 11, C.bearFur, [-0.04, 0.412, 0]);
  ring(m, [0.105, 0.028], color, [0.2, 0.21, 0], NO_TURN, 9);
  if (motif) face(m, motif, 0.11, [-0.04, 0.2, 0.212]);
  else {
    m.triangles(
      [
        [-0.13, 0.25, 0.212],
        [0.05, 0.25, 0.212],
        [-0.04, 0.12, 0.2],
      ],
      C.rose,
    );
    for (const s of [-1, 1])
      disc(m, 0.048, C.rose, [-0.04 + s * 0.043, 0.258, 0.214]);
  }
};

const teddy: Draw = (m, { colors, motif }) => {
  const panda = motif === "panda";
  const fur = panda ? C.white : paper(colors[0]);
  const limb = panda ? C.ink : fur;
  const light = lighter(fur, 0.5);
  // Dark eyes do not show on dark fur.
  const dark = new Color(fur).getHSL({ h: 0, s: 0, l: 0 }).l < 0.12;
  const eye = panda || dark ? C.white : C.ink;
  m.tube([0.15, 0.2, 0.32], 9, fur, [0, 0.18, 0]);
  m.tube([0.1, 0.12, 0.02], 9, light, [0, 0.18, 0.17], TO_FRONT);
  m.tube([0.17, 0.19, 0.17], 9, fur, [0, 0.44, 0.01]);
  m.tube([0.1, 0.17, 0.08], 9, fur, [0, 0.565, 0.01]);
  m.tube([0.07, 0.08, 0.05], 8, light, [0, 0.43, 0.19], TO_FRONT);
  m.box([0.05, 0.035, 0.03], C.ink, [0, 0.455, 0.215]);
  for (const s of [-1, 1]) {
    if (motif === "cat") {
      m.cone([0.075, 0.17], 4, fur, [s * 0.11, 0.65, 0], [0, 0, -s * 0.2]);
    } else {
      const ear = motif === "capybara" ? 0.042 : 0.066;
      m.tube([ear, ear, 0.06], 8, limb, [s * 0.14, 0.61, 0], TO_FRONT);
      if (!panda) {
        const inner = ear * 0.55;
        m.tube([inner, inner, 0.066], 7, light, [s * 0.14, 0.61, 0], TO_FRONT);
      }
    }
    if (panda) m.box([0.075, 0.075, 0.012], C.ink, [s * 0.08, 0.5, 0.178]);
    m.box([0.032, 0.04, 0.02], eye, [s * 0.075, 0.5, 0.185]);
    m.tube(
      [0.05, 0.06, 0.2],
      7,
      limb,
      [s * 0.2, 0.24, 0.05],
      [-0.5, 0, s * 0.7],
    );
    m.tube([0.07, 0.075, 0.16], 8, limb, [s * 0.13, 0.076, 0.14], TO_FRONT);
    m.tube([0.042, 0.042, 0.012], 7, light, [s * 0.13, 0.076, 0.226], TO_FRONT);
  }
  // The bow.
  for (const s of [-1, 1]) {
    m.triangles(
      [
        [0, 0.345, 0.2],
        [s * 0.11, 0.395, 0.19],
        [s * 0.11, 0.295, 0.19],
      ],
      C.blue,
    );
  }
};

const card: Draw = (m, { colors }) => {
  const color = paper(colors[0]);
  // An envelope behind a card that is a little open.
  m.group([0.1, 0, -0.12], [-0.12, -0.12, -0.08], (g) => {
    g.box([0.48, 0.34, 0.02], C.paper, [0, 0.17, 0]);
    g.triangles(
      [
        [-0.24, 0.34, 0.013],
        [0.24, 0.34, 0.013],
        [0, 0.15, 0.02],
      ],
      C.line,
    );
    disc(g, 0.036, C.rose, [0, 0.17, 0.024]);
  });
  m.group([-0.08, 0, 0.1], [-0.1, 0.24, 0], (g) => {
    g.box([0.38, 0.56, 0.014], color, [0, 0.28, 0]);
    g.box([0.3, 0.46, 0.006], lighter(color, 0.65), [0, 0.28, 0.01]);
    for (const s of [-1, 1]) disc(g, 0.062, C.rose, [s * 0.054, 0.34, 0.016]);
    g.triangles(
      [
        [-0.112, 0.32, 0.016],
        [0.112, 0.32, 0.016],
        [0, 0.17, 0.016],
      ],
      C.rose,
    );
  });
  m.group([-0.08, 0, 0.08], [-0.02, 0.5, 0], (g) =>
    g.box([0.38, 0.56, 0.012], darker(color, 0.12), [0.03, 0.28, -0.05]),
  );
};

/** For everything without a model of its own. */
const parcel: Draw = (m, { colors }) => {
  const color = paper(colors[0]);
  const ribbon = colors[1] ? paper(colors[1]) : C.sun;
  m.group([0, 0, 0], [0, 0.4, 0], (g) => {
    g.box([0.42, 0.34, 0.34], color, [0, 0.17, 0]);
    g.box([0.46, 0.09, 0.38], darker(color, 0.12), [0, 0.375, 0]);
    g.box([0.075, 0.425, 0.386], ribbon, [0, 0.213, 0]);
    g.box([0.466, 0.425, 0.075], ribbon, [0, 0.213, 0]);
    for (const s of [-1, 1]) {
      g.group([0, 0.42, 0], [0, 0, -s * 0.5], (bow) =>
        ring(bow, [0.062, 0.022], ribbon, [s * 0.07, 0.05, 0], NO_TURN, 7),
      );
    }
  });
};

export const PRODUCT_MODELS: Record<ProductKind, Draw> = {
  book: (m, { colors }) =>
    m.group(BOOK_AT, BOOK_TURN, (g) =>
      covers(g, [BOOK.width, BOOK.height, BOOK.depth], paper(colors[0])),
    ),
  "exercise-book": exerciseBook,
  "spiral-notebook": spiralNotebook,
  "leather-notebook": leatherNotebook,
  binder,
  planner,
  ballpoint,
  "gel-pen": gelPen,
  "fountain-pen": fountainPen,
  highlighter,
  marker,
  "felt-pens": feltPens,
  pencil: woodPencil,
  "mechanical-pencil": mechanicalPencil,
  leads,
  ink,
  crayons,
  "color-pencils": colorPencils,
  scissors,
  calculator,
  ruler,
  sharpener,
  compass,
  glue,
  tape,
  eraser,
  "correction-tape": correctionTape,
  "sticky-notes": stickyNotes,
  "craft-paper": craftPaper,
  "sketch-pad": sketchPad,
  clay,
  "paint-pots": paintPots,
  "paint-pan": paintPan,
  "paint-tube": paintTube,
  brush,
  canvas,
  stapler,
  clips,
  backpack,
  "pencil-case": pencilCase,
  bottle,
  mug,
  teddy,
  card,
  parcel,
};

const made = new Map<string, BufferGeometry>();

/** The same look is the same geometry, for as long as the page is open. */
export function productModel(look: ProductLook): BufferGeometry {
  const key = `${look.kind}/${look.motif}/${look.colors.join()}`;
  let geometry = made.get(key);
  if (!geometry) {
    const model = new PaperModel();
    PRODUCT_MODELS[look.kind](model, look);
    geometry = model.build();
    made.set(key, geometry);
  }
  return geometry;
}
