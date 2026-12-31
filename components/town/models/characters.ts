// The visitor and the shopkeepers. They look to +z and are about 1.4 high.
import type { BufferGeometry } from "three";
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
  return model.build();
};

/** Triangles for both sides of a face: `points` gives them for one side. */
const mirrored = (
  m: PaperModel,
  color: string,
  points: (s: 1 | -1) => Vec3[],
) => {
  m.triangles(points(1), color);
  m.triangles(points(-1), color);
};

function person(m: PaperModel, coat: string) {
  const hat = coat === C.sun ? C.blue : C.sun;
  for (const s of [-1, 1]) {
    m.box([0.12, 0.38, 0.13], coat, [s * 0.29, 0.58, 0.05], [-0.3, 0, s * 0.3]);
    m.box([0.1, 0.09, 0.1], C.paper, [s * 0.35, 0.4, 0.12]);
    m.box([0.05, 0.08, 0.03], C.ink, [s * 0.085, 1.02, 0.225]);
    m.box([0.07, 0.035, 0.02], C.rose, [s * 0.145, 0.93, 0.21], [0, s * 0.4, 0]);
  }
  m.box([0.09, 0.025, 0.02], C.ink, [0, 0.92, 0.232]);
  m.tube([0.19, 0.27, 0.46], 6, coat, [0, 0.59, 0]);
  m.box([0.05, 0.36, 0.02], C.white, [0, 0.6, 0.235], [-0.17, 0, 0]);
  // The school bag.
  m.box([0.34, 0.36, 0.16], C.rose, [0, 0.62, -0.26]);
  m.box([0.24, 0.16, 0.05], C.butter, [0, 0.56, -0.36]);
  m.tube([0.25, 0.21, 0.38], 8, C.paper, [0, 1, 0]);
  // A hat of folded paper.
  mirrored(m, hat, (s) => [
    [-0.4, 1.16, 0], [0, 1.18, s * 0.34], [0, 1.54, 0],
    [0.4, 1.16, 0], [0, 1.18, s * 0.34], [0, 1.54, 0],
    [-0.4, 1.16, 0], [0.4, 1.16, 0], [0, 1.18, s * 0.34],
  ]);
  mirrored(m, C.white, (s) => [
    [-0.42, 1.12, 0], [0, 1.12, s * 0.37], [-0.05, 1.26, s * 0.3],
    [0.42, 1.12, 0], [0, 1.12, s * 0.37], [0.05, 1.26, s * 0.3],
  ]);
}

type Fur = { fur: string; light: string; inner: string };

/** The body, the scarf and the arms of every animal. */
function animalBody(m: PaperModel, { fur, light }: Fur, scarf: string) {
  for (const s of [-1, 1]) {
    m.box([0.11, 0.34, 0.12], fur, [s * 0.3, 0.52, 0.06], [-0.35, 0, s * 0.35]);
  }
  m.tube([0.17, 0.29, 0.5], 6, fur, [0, 0.48, 0]);
  m.triangles(
    [
      [-0.15, 0.68, 0.2],
      [0.15, 0.68, 0.2],
      [0, 0.34, 0.3],
    ],
    light,
  );
  m.tube([0.21, 0.23, 0.09], 6, scarf, [0, 0.74, 0]);
  m.box([0.1, 0.26, 0.04], scarf, [0.12, 0.62, 0.24], [-0.15, 0, 0.12]);
}

/** A folded kite: `long` is how far the nose comes out. */
function animalHead(m: PaperModel, { fur, light }: Fur, long: number) {
  const nose: Vec3 = [0, 0.86, long];
  const brow: Vec3 = [0, 1.18, 0.14];
  const back: Vec3 = [0, 1, -0.26];
  const chin: Vec3 = [0, 0.77, 0.05];
  mirrored(m, fur, (s) => {
    const cheek: Vec3 = [s * 0.36, 0.97, 0.06];
    const crown: Vec3 = [s * 0.2, 1.22, 0.02];
    return [
      nose, cheek, crown, nose, crown, brow, brow, crown, back,
      crown, cheek, back, cheek, back, chin,
    ];
  });
  mirrored(m, light, (s) => [nose, [s * 0.36, 0.97, 0.06], chin]);
  m.box([0.08, 0.06, 0.06], C.ink, [0, 0.87, long]);
  // On the face between the nose and the crown: a short face is steeper.
  const z = 0.1 + long * 0.37;
  for (const s of [-1, 1]) {
    m.box([0.055, 0.075, 0.04], C.ink, [s * 0.145, 1.05, z], [-0.6, s * 0.5, 0]);
  }
}

/** Two triangles that stand up: `base` x from and to, and the tip. */
function pointedEars(
  m: PaperModel,
  { fur, inner }: Fur,
  tip: [number, number],
) {
  mirrored(m, fur, (s) => [
    [s * 0.09, 1.17, 0.06], [s * 0.34, 1.06, 0.02], [s * tip[0], tip[1], -0.02],
    [s * 0.09, 1.17, 0.06], [s * 0.34, 1.06, 0.02], [s * 0.2, 1.1, -0.12],
  ]);
  mirrored(m, inner, (s) => [
    [s * 0.15, 1.18, 0.08],
    [s * 0.29, 1.12, 0.05],
    [s * (tip[0] - 0.015), tip[1] - 0.1, 0.01],
  ]);
}

const FURS: Record<Exclude<Look["character"], "person">, Fur> = {
  fox: { fur: C.orange, light: C.white, inner: C.white },
  cat: { fur: "#8f9bbf", light: C.white, inner: C.pink },
  rabbit: { fur: C.white, light: C.paper, inner: C.pink },
  bear: { fur: "#b07d52", light: C.wood, inner: C.wood },
};

function fox(m: PaperModel, fur: Fur) {
  animalHead(m, fur, 0.46);
  pointedEars(m, fur, [0.3, 1.5]);
  const root: Vec3 = [0, 0.34, -0.22];
  const top: Vec3 = [0, 0.7, -0.42];
  const low: Vec3 = [0, 0.44, -0.56];
  mirrored(m, fur.fur, (s) => {
    const side: Vec3 = [s * 0.17, 0.6, -0.5];
    return [root, side, top, root, side, low];
  });
  mirrored(m, C.white, (s) => {
    const side: Vec3 = [s * 0.17, 0.6, -0.5];
    const tip: Vec3 = [0, 0.98, -0.66];
    return [side, top, tip, side, low, tip];
  });
}

function cat(m: PaperModel, fur: Fur) {
  animalHead(m, fur, 0.31);
  pointedEars(m, fur, [0.29, 1.4]);
  for (const s of [-1, 1]) {
    for (const lift of [-0.05, 0.03]) {
      m.box(
        [0.2, 0.012, 0.012],
        C.ink,
        [s * 0.25, 0.9 + lift, 0.22],
        [0, s * 0.6, s * lift * 3],
      );
    }
  }
  m.box([0.08, 0.08, 0.34], fur.fur, [0, 0.38, -0.36], [0.5, 0, 0]);
  m.box([0.08, 0.42, 0.08], fur.fur, [0, 0.62, -0.54], [-0.25, 0, 0]);
  m.box([0.085, 0.12, 0.085], C.white, [0, 0.85, -0.6], [-0.25, 0, 0]);
}

function rabbit(m: PaperModel, fur: Fur) {
  animalHead(m, fur, 0.3);
  for (const s of [-1, 1]) {
    m.group([s * 0.15, 1.15, -0.02], [-0.12, 0, -s * 0.14], (ear) =>
      ear
        .box([0.13, 0.46, 0.05], fur.fur, [0, 0.23, 0])
        .box([0.07, 0.34, 0.02], fur.inner, [0, 0.23, 0.03]),
    );
  }
  m.box([0.1, 0.07, 0.03], C.white, [0, 0.8, 0.24]);
  m.tube([0.07, 0.1, 0.14], 6, C.white, [0, 0.4, -0.32], [1.2, 0, 0]);
}

function bear(m: PaperModel, fur: Fur) {
  animalHead(m, fur, 0.36);
  for (const s of [-1, 1]) {
    const at: Vec3 = [s * 0.25, 1.24, 0];
    m.tube([0.12, 0.12, 0.08], 7, fur.fur, at, [Math.PI / 2, 0, 0]);
    m.tube(
      [0.07, 0.07, 0.03],
      7,
      fur.inner,
      [at[0], at[1], 0.05],
      [Math.PI / 2, 0, 0],
    );
  }
  m.box([0.2, 0.14, 0.16], fur.light, [0, 0.86, 0.26]);
  m.tube([0.06, 0.08, 0.1], 6, fur.fur, [0, 0.38, -0.3], [1.2, 0, 0]);
}

const ANIMALS = { fox, cat, rabbit, bear };
const models = new Map<string, CharacterModel>();

export function buildCharacter({ character, outfit }: Look): CharacterModel {
  const key = `${character}:${outfit}`;
  const known = models.get(key);
  if (known) return known;

  const paper = C[outfit];
  const model: CharacterModel =
    character === "person"
      ? {
          body: built((m) => person(m, paper)),
          leg: built((m) =>
            m
              .box([0.15, 0.3, 0.16], C.ink, [0, -0.15, 0])
              .box([0.17, 0.09, 0.26], C.white, [0, -0.335, 0.04]),
          ),
          hip: { x: 0.11, y: 0.38 },
        }
      : {
          body: built((m) => {
            const fur = FURS[character];
            animalBody(m, fur, paper);
            ANIMALS[character](m, fur);
          }),
          leg: built((m) => m.box([0.15, 0.26, 0.17], C.ink, [0, -0.13, 0.02])),
          hip: { x: 0.12, y: 0.26 },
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
    books.slice(0, [0, 1, 3, 5][level]).forEach(([color, x, height, z], i) =>
      m.box([0.07, height, 0.16], color, [x, height / 2, z], [0, 0, 0.12 - i * 0.06]),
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
