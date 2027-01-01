// The visitor and the shopkeepers. They look to +z and are about 1.4 high.
import { Color, type BufferGeometry } from "three";
import type { Look } from "@/lib/town/character";
import { TOWN_COLORS as C } from "@/lib/town/colors";
import { PaperModel, type Vec3 } from "./paper-model";

export type CharacterModel = {
  body: BufferGeometry;
  /** One leg. Its origin is the hip, so that it swings. */
  leg: BufferGeometry;
  /** The hips, from the middle. */
  hip: { x: number; y: number };
};

const built = (draw: (model: PaperModel) => void) => {
  const model = new PaperModel();
  draw(model);
  return model
    .shade({ cell: 0.045, reach: 0.3, dark: 0.55, split: 0, ground: false })
    .build();
};

/** Lighter or darker paper of the same color. */
const tone = (color: string, by: number) =>
  `#${new Color(color).offsetHSL(0, 0, by).getHexString()}`;

/** Two shiny eyes, and red cheeks below them. */
function face(
  m: PaperModel,
  { x, y, z }: { x: number; y: number; z: number },
  cheeks: string,
) {
  for (const s of [-1, 1]) {
    m.ball([0.04, 0.055, 0.025], C.eye, [s * x, y, z], [0, s * 0.45, 0]);
    m.ball([0.014, 0.016, 0.01], C.white, [
      s * x + 0.014,
      y + 0.022,
      z + 0.022,
    ]);
    m.ball(
      [0.045, 0.027, 0.014],
      cheeks,
      [s * (x + 0.075), y - 0.085, z - 0.035],
      [0, s * 0.75, 0],
    );
  }
}

/** A sweater with sleeves, the same for everybody. */
function sweater(m: PaperModel, coat: string, hand: string) {
  m.spin(
    [
      [0, 0.79, 0, 1],
      [0.1, 0.78, 0.4, 1],
      [0.165, 0.72, 1, 0.6],
      [0.215, 0.56, 1, 0.25],
      [0.235, 0.42, 1, -0.1],
      [0.21, 0.32, 0.8, -0.8],
      [0.1, 0.29, 0, -1],
      [0, 0.29, 0, -1],
    ],
    coat,
    [0, 0, 0],
  );
  m.tube([0.228, 0.222, 0.05], 18, tone(coat, -0.08), [0, 0.37, 0]);
  for (const s of [-1, 1]) {
    m.limb([s * 0.17, 0.68, 0], [s * 0.3, 0.47, 0.08], coat, 0.072, 0.066);
    m.ball([0.062, 0.062, 0.062], hand, [s * 0.325, 0.42, 0.1]);
  }
}

function person(m: PaperModel, coat: string) {
  sweater(m, coat, C.skin);
  for (const y of [0.62, 0.52])
    m.ball([0.02, 0.02, 0.012], C.white, [0, y, 0.215]);
  // The school bag.
  m.box([0.34, 0.36, 0.16], C.red, [0, 0.57, -0.26], undefined, 0.06);
  m.box([0.36, 0.16, 0.19], C.redDark, [0, 0.69, -0.26], undefined, 0.06);
  m.box([0.22, 0.14, 0.06], C.sun, [0, 0.49, -0.35], undefined, 0.03);
  m.ball([0.025, 0.025, 0.02], C.sun, [0, 0.63, -0.36]);
  for (const s of [-1, 1]) {
    m.limb([s * 0.12, 0.76, -0.16], [s * 0.15, 0.7, 0.13], C.redDark, 0.026);
    m.limb([s * 0.15, 0.7, 0.13], [s * 0.17, 0.52, 0.16], C.redDark, 0.026);
  }

  // The head, with hair all around the face.
  m.ball([0.3, 0.28, 0.28], C.skin, [0, 1.02, 0.02]);
  m.ball([0.325, 0.3, 0.29], C.hair, [0, 1.07, -0.045]);
  for (const [x, turn] of [
    [-0.14, 0.5],
    [0.03, 0.15],
    [0.17, -0.45],
  ]) {
    m.ball([0.12, 0.07, 0.06], C.hair, [x, 1.19, 0.22], [0.3, 0, turn]);
  }
  for (const s of [-1, 1]) {
    m.ball([0.05, 0.13, 0.08], C.hair, [s * 0.285, 0.97, 0.08]);
  }
  face(m, { x: 0.115, y: 1.01, z: 0.278 }, C.blush);
  m.ball([0.022, 0.018, 0.02], tone(C.skin, -0.08), [0, 0.965, 0.305]);
  m.ball([0.035, 0.011, 0.012], C.redDark, [0, 0.905, 0.285]);

  // The leaf hat, with a ribbon in the color of the sweater.
  m.spin(
    [
      [0, 1.53, 0, 1],
      [0.03, 1.52, 0.7, 1],
      [0.44, 1.2, 0.62, 1],
      [0.455, 1.18, 1, -0.2],
      [0.43, 1.18, -0.4, -1],
      [0, 1.36, 0, -1],
    ],
    C.straw,
    [0, 0, 0],
    undefined,
    28,
  );
  for (const share of [0.3, 0.5, 0.7, 0.88]) {
    const radius = 0.03 + 0.41 * share;
    const y = 1.52 - 0.32 * share;
    m.spin(
      [
        [radius - 0.008, y + 0.014, 0.4, 1],
        [radius + 0.01, y, 0.8, 1],
      ],
      share === 0.7 ? coat : tone(C.straw, -0.08),
      [0, 0, 0],
      undefined,
      28,
    );
  }
}

type Fur = { fur: string; light: string; inner: string };

/** The sweater, a scarf and the head of every animal. */
function animal(
  m: PaperModel,
  { fur, light }: Fur,
  coat: string,
  snout: number,
) {
  sweater(m, coat, fur);
  const scarf = coat === C.sun || coat === C.rose ? C.tile : C.red;
  m.tube([0.185, 0.215, 0.1], 18, scarf, [0, 0.77, 0]);
  m.box([0.1, 0.24, 0.05], scarf, [0.1, 0.64, 0.2], [-0.2, 0, 0.12], 0.02);
  m.box([0.1, 0.03, 0.055], C.white, [0.115, 0.55, 0.222], [-0.2, 0, 0.12]);

  m.ball([0.34, 0.3, 0.3], fur, [0, 1.05, 0]);
  // Full cheeks, and the snout between them.
  for (const s of [-1, 1])
    m.ball([0.15, 0.13, 0.12], light, [s * 0.11, 0.945, 0.2]);
  m.ball([0.12, 0.1, 0.1 + snout], light, [0, 0.965, 0.24]);
  m.ball([0.042, 0.032, 0.03], C.eye, [0, 1.015, 0.325 + snout * 0.95]);
  face(m, { x: 0.145, y: 1.1, z: 0.265 }, C.blush);
}

/** Two ears with a soft tip: `tip` is from the root. */
function pointedEars(m: PaperModel, { fur, inner }: Fur, high: number) {
  for (const s of [-1, 1]) {
    m.group([s * 0.2, 1.25, 0], [-0.08, 0, -s * 0.32], (ear) =>
      ear
        .spin(
          [
            [0, high, 0, 1],
            [0.025, high - 0.01, 0.8, 0.8],
            [0.095, high * 0.35, 1, 0.45],
            [0.115, -0.06, 1, 0.1],
            [0, -0.06, 0, -1],
          ],
          fur,
          [0, 0, 0],
        )
        .ball(
          [0.06, high * 0.36, 0.03],
          inner,
          [0, high * 0.32, 0.075],
          [-0.2, 0, 0],
        ),
    );
  }
}

const FURS: Record<Exclude<Look["character"], "person">, Fur> = {
  fox: { fur: C.orange, light: C.white, inner: C.plaster },
  cat: { fur: C.catFur, light: C.white, inner: C.pink },
  rabbit: { fur: C.white, light: C.paper, inner: C.pink },
  bear: { fur: C.bearFur, light: C.straw, inner: C.wood },
};

function fox(m: PaperModel, fur: Fur) {
  pointedEars(m, fur, 0.27);
  m.limb([0, 0.36, -0.2], [0, 0.56, -0.46], fur.fur, 0.07, 0.13);
  m.limb([0, 0.58, -0.47], [0, 0.82, -0.5], C.white, 0.122, 0.035);
}

function cat(m: PaperModel, fur: Fur) {
  pointedEars(m, fur, 0.2);
  // Stripes on the head, and whiskers.
  for (const x of [-0.08, 0, 0.08]) {
    m.ball(
      [0.018, 0.07, 0.05],
      tone(fur.fur, -0.14),
      [x, 1.315 - Math.abs(x) * 0.25, 0.09],
      [-0.9, 0, 0],
    );
  }
  for (const s of [-1, 1]) {
    for (const lift of [-0.02, 0.03]) {
      m.limb(
        [s * 0.2, 0.955 + lift, 0.27],
        [s * 0.38, 0.955 + lift * 2.4, 0.2],
        C.case,
        0.006,
      );
    }
  }
  m.limb([0, 0.36, -0.2], [0, 0.4, -0.42], fur.fur, 0.045);
  m.limb([0, 0.4, -0.42], [0.04, 0.72, -0.5], fur.fur, 0.045);
  m.limb([0.04, 0.72, -0.5], [0.05, 0.82, -0.47], C.white, 0.046);
}

function rabbit(m: PaperModel, fur: Fur) {
  for (const s of [-1, 1]) {
    m.group([s * 0.13, 1.28, -0.02], [-0.14, 0, -s * 0.16], (ear) =>
      ear
        .ball([0.085, 0.27, 0.055], fur.fur, [0, 0.2, 0])
        .ball([0.048, 0.2, 0.03], fur.inner, [0, 0.2, 0.034]),
    );
  }
  for (const s of [-1, 1])
    m.box([0.03, 0.045, 0.02], C.white, [s * 0.016, 0.885, 0.3]);
  m.ball([0.1, 0.1, 0.09], C.white, [0, 0.4, -0.26]);
}

function bear(m: PaperModel, fur: Fur) {
  for (const s of [-1, 1]) {
    m.ball([0.115, 0.115, 0.07], fur.fur, [s * 0.235, 1.29, -0.02]);
    m.ball([0.068, 0.068, 0.04], fur.inner, [s * 0.235, 1.29, 0.035]);
  }
  m.ball([0.075, 0.075, 0.06], fur.fur, [0, 0.4, -0.24]);
}

/** How far the nose comes out. */
const SNOUTS = { fox: 0.11, cat: 0.015, rabbit: 0.01, bear: 0.05 };
const ANIMALS = { fox, cat, rabbit, bear };
const models = new Map<string, CharacterModel>();

export function buildCharacter({ character, outfit }: Look): CharacterModel {
  const key = `${character}:${outfit}`;
  const known = models.get(key);
  if (known) return known;

  const coat = C[outfit];
  const model: CharacterModel = {
    body: built((m) => {
      if (character === "person") return person(m, coat);
      const fur = FURS[character];
      animal(m, fur, coat, SNOUTS[character]);
      ANIMALS[character](m, fur);
    }),
    leg: built((m) => {
      m.limb([0, -0.02, 0], [0, -0.2, 0], C.case, 0.082, 0.075);
      const shoe = character === "person" ? C.white : FURS[character].fur;
      m.ball([0.095, 0.075, 0.14], shoe, [0, -0.275, 0.035]);
      m.box(
        [0.17, 0.035, 0.25],
        character === "person" ? C.red : C.timber,
        [0, -0.33, 0.035],
      );
    }),
    hip: { x: 0.105, y: 0.35 },
  };
  models.set(key, model);
  return model;
}

const baskets = new Map<number, BufferGeometry>();

/** The basket on the arm, with 0 to 3 levels of books. */
export function buildBasket(level: 0 | 1 | 2 | 3): BufferGeometry {
  const known = baskets.get(level);
  if (known) return known;
  const geometry = built((m) => {
    m.tube([0.2, 0.15, 0.2], 6, C.wood, [0, 0, 0]);
    const books: [string, number, number, number][] = [
      [C.blue, -0.07, 0.24, 0],
      [C.rose, 0.03, 0.3, 0.03],
      [C.sun, 0.1, 0.22, -0.04],
      [C.leaf, -0.02, 0.36, -0.07],
      [C.pink, -0.12, 0.32, 0.05],
    ];
    books
      .slice(0, [0, 1, 3, 5][level])
      .forEach(([color, x, height, z], i) =>
        m.box(
          [0.07, height, 0.16],
          color,
          [x, height / 2, z],
          [0, 0, 0.12 - i * 0.06],
        ),
      );
    for (let i = 0; i < 7; i++) {
      const a = (i / 6) * Math.PI;
      m.box(
        [0.03, 0.12, 0.03],
        C.wood,
        [0, 0.1 + Math.sin(a) * 0.24, Math.cos(a) * 0.18],
        [-a, 0, 0],
      );
    }
  });
  baskets.set(level, geometry);
  return geometry;
}
