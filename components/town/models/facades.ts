// The buildings of the town. The origin is the middle of the ground, and the
// front looks to +z. The look comes from the approved bookshop mockup.
import { CylinderGeometry, ExtrudeGeometry, Shape, type BufferGeometry } from "three";
import { TOWN_COLORS as C } from "@/lib/town/colors";
import type { Facade } from "@/lib/town/shops";
import { once, PaperModel, type Vec3 } from "./paper-model";
import { flowers, pot } from "./plants";
import {
  awning,
  BOOKS,
  book,
  D,
  doorway,
  gableSides,
  H,
  lightWall,
  ridge,
  openings,
  pencil,
  room,
  shopWindow,
  tiles,
  W,
  wall,
} from "./parts";

export type FacadeModel = {
  solid: BufferGeometry;
  /** The windows and lamps, which shine at night. */
  glow: BufferGeometry;
  /** The middle of the sign. */
  signAt: Vec3;
  signSize: [number, number];
};

const SIGN: [number, number] = [2.4, 0.47];
const SIGN_AT: Vec3 = [0, 2.46, D + 0.11];
function signBoard(model: PaperModel, y = 2.46) {
  model.box([2.66, 0.66, 0.08], C.timber, [0, y, D + 0.04]);
  model.box([2.5, 0.52, 0.1], C.ink, [0, y, D + 0.05]);
  // Two lamps that shine on the name.
  for (const x of [-0.8, 0.8]) {
    model.limb([x, y + 0.34, D + 0.04], [x, y + 0.46, D + 0.24], C.case, 0.02);
    model.cone([0.1, 0.12], 10, C.case, [x, y + 0.42, D + 0.27], [-0.5, 0, 0]);
  }
}

const circle = (x: number, y: number, r: number): [number, number][] =>
  Array.from({ length: 28 }, (_, i) => {
    const angle = (i / 28) * Math.PI * 2;
    return [x + Math.cos(angle) * r, y + Math.sin(angle) * r];
  });

type Draw = (solid: PaperModel, glow: PaperModel) => void;
function make(draw: Draw, signAt = SIGN_AT, signSize = SIGN): FacadeModel {
  const solid = new PaperModel();
  const glow = new PaperModel();
  draw(solid, glow);
  pot(solid, [1.92, 0, D + 0.36], 1.15, C.pink);
  return {
    solid: solid.shade({ cell: 0.12, reach: 1, split: 0.85 }).build(),
    glow: glow.build(),
    signAt,
    signSize,
  };
}

/** The front and the back wall under a roof with its ridge to the front. */
function gableWalls(solid: PaperModel, glow: PaperModel, top: number) {
  const roof: [number, number][] = [
    [W, H],
    [0, top],
    [-W, H],
  ];
  const attic = circle(0, 3.22, 0.32);
  wall(solid, [...doorway, ...roof], C.plaster, D - 0.14, [shopWindow, attic]);
  wall(solid, [[-W, 0], [W, 0], ...roof], C.plaster, -D);
  wall(glow, circle(0, 3.22, 0.33), C.glow, D - 0.12, [], 0.02);
  wall(solid, circle(0, 3.22, 0.4), C.blue, D, [circle(0, 3.22, 0.31)], 0.06);
}

/** Books: the roof is an open book, face down, with a folded corner. */
const bookshop = () =>
  make((solid, glow) => {
    const angle = 0.66;
    const top = H + W * Math.tan(angle);
    const length = 2.5 / Math.cos(angle);
    const cover = 1.95;
    const pages = 1.84;
    const ear = 0.85;

    room(solid, C.plaster, C.blue);
    lightWall(glow);
    gableWalls(solid, glow, top);
    openings(solid, C.blue, C.sun);
    awning(solid, C.rose, C.white);
    signBoard(solid);

    solid.box([1.66, 0.06, 0.5], C.wood, [-0.75, 0.62, D - 0.36]);
    const flat: Vec3 = [0, Math.PI / 2, 0];
    book(solid, [0.12, 0.56, 0.4], C.rose, [-1.3, 0.65, D - 0.36], flat);
    book(solid, [0.12, 0.66, 0.44], C.blue, [-0.75, 0.65, D - 0.38], flat);
    book(solid, [0.12, 0.5, 0.38], C.leaf, [-0.22, 0.65, D - 0.36], flat);

    gableSides(solid, top, angle, (m, s) => {
      m.box([length - 0.08, 0.24, 2 * pages], C.page, [
        (s * (length - 0.08)) / 2,
        0.12,
        0,
      ]);
      for (const y of [0.05, 0.1, 0.15, 0.2]) {
        m.box([length - 0.06, 0.012, 2 * pages + 0.02], C.line, [
          (s * (length - 0.06)) / 2,
          y,
          0,
        ]);
      }
      const outline = new Shape();
      outline.moveTo(0, -cover);
      outline.lineTo(0, cover);
      if (s > 0) {
        outline.lineTo(length - ear, cover);
        outline.lineTo(length, cover - ear);
      } else {
        outline.lineTo(length, cover);
      }
      outline.lineTo(length, -cover);
      const sheet = new ExtrudeGeometry(outline, {
        depth: 0.09,
        bevelEnabled: false,
      });
      sheet.rotateX(Math.PI / 2);
      if (s < 0) sheet.rotateY(Math.PI);
      m.group([0, 0.33, 0], [0, 0, 0], (g) => g.shape(sheet, C.blue));
      if (s > 0) {
        m.triangles(
          [
            [length - ear, 0.34, cover],
            [length, 0.34, cover - ear],
            [length - ear + 0.06, 0.54, cover - ear + 0.06],
          ],
          C.blueLight,
        );
      }
      m.box([0.95, 0.03, 1.5], C.butter, [s * 1.35, 0.34, -0.25]);
      m.box([0.1, 0.04, 1], C.ink, [s * 1.2, 0.35, -0.25]);
      m.box([0.07, 0.04, 0.6], C.ink, [s * 1.5, 0.35, -0.25]);
    });
    const lying: Vec3 = [Math.PI / 2, 0, 0];
    solid.tube([0.31, 0.31, 2 * cover], 8, C.blue, [0, top + 0.1, 0], lying);
    solid.tube(
      [0.22, 0.22, 2 * pages + 0.24],
      6,
      C.page,
      [0, top + 0.04, 0],
      lying,
    );
    // The bookmark.
    const z = cover + 0.04;
    const low = cover + 0.1;
    solid.triangles(
      [
        [-0.1, top, z], [0.1, top, z], [0.1, top - 0.44, low],
        [-0.1, top, z], [0.1, top - 0.44, low], [0, top - 0.34, low],
        [-0.1, top, z], [0, top - 0.34, low], [-0.1, top - 0.44, low],
      ],
      C.sun,
    );
    // The chimney is a pile of books.
    solid.group([-1.25, 3.15, -0.7], [0, 0, 0], (pile) => {
      pile.box([0.62, 0.9, 0.5], C.paper, [0, 0, 0]);
      [C.rose, C.sun, C.leaf].forEach((color, i) =>
        pile.group([0, 0.45 + i * 0.2, 0], [0, [0.1, -0.2, 0.28][i], 0], (b) =>
          b
            .box([0.86, 0.04, 0.66], color, [0, 0.02, 0])
            .box([0.78, 0.12, 0.6], C.page, [0.02, 0.1, 0])
            .box([0.86, 0.04, 0.66], color, [0, 0.18, 0])
            .box([0.04, 0.2, 0.66], color, [-0.42, 0.1, 0]),
        ),
      );
    });
  });

/** Notebooks: a spiral notebook with squared pages leans back as the roof. */
const notebookShop = () =>
  make((solid, glow) => {
    room(solid, C.white, C.rose);
    lightWall(glow);
    // Higher than the other walls: the roof comes down over the sign.
    const low = 3.05;
    const back = 4.6;
    wall(solid, [...doorway, [W, low], [-W, low]], C.white, D - 0.14, [
      shopWindow,
    ]);
    wall(solid, [[-W, 0], [W, 0], [W, back], [-W, back]], C.white, -D);
    for (const s of [-1, 1]) {
      const x = s * (W - 0.07);
      solid.box([0.14, low - H, 2 * D], C.white, [x, (low + H) / 2, 0]);
      solid.triangles(
        [
          [x, low, D],
          [x, low, -D],
          [x, back, -D],
        ],
        C.white,
      );
    }
    openings(solid, C.rose, C.mint);
    awning(solid, C.sun, C.white);
    signBoard(solid);

    const angle = Math.atan2(back - low, 2 * D);
    const length = 3.95;
    solid.group([0, (back + low) / 2 + 0.06, 0], [angle, 0, 0], (m) => {
      m.box([4.9, 0.1, length], C.rose, [0, 0.05, 0]);
      m.box([4.7, 0.2, length - 0.2], C.page, [0, 0.2, 0]);
      m.box([4.72, 0.04, length - 0.18], C.white, [0, 0.32, 0]);
      for (let i = 1; i < 12; i++) {
        m.box([0.025, 0.012, length - 0.2], C.sky, [-2.36 + i * 0.393, 0.345, 0]);
      }
      for (let i = 1; i < 9; i++) {
        m.box([4.7, 0.012, 0.025], C.sky, [0, 0.345, -1.87 + i * 0.41]);
      }
      m.box([0.04, 0.016, length - 0.2], C.rose, [-1.6, 0.35, 0]);
      // A smile, drawn on the page.
      for (const x of [0.1, 1.1]) {
        m.box([0.2, 0.02, 0.34], C.ink, [x, 0.355, 0]);
      }
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * (0.12 + (i / 8) * 0.76);
        m.box(
          [0.27, 0.02, 0.1],
          C.ink,
          [0.6 - Math.cos(a) * 0.72, 0.355, 0.35 + Math.sin(a) * 0.45],
          [0, -Math.atan2(Math.cos(a) * 0.45, Math.sin(a) * 0.72), 0],
        );
      }
      for (let i = 0; i < 11; i++) {
        const ring = -2.15 + i * 0.43;
        m.group([ring, 0.2, -length / 2 + 0.05], [0, Math.PI / 2, 0], (r) => {
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            r.box(
              [0.3, 0.06, 0.06],
              C.ink,
              [Math.cos(a) * 0.24, Math.sin(a) * 0.24, 0],
              [0, 0, a + Math.PI / 2],
            );
          }
        });
      }
    });
    // Notebooks in the window.
    solid.box([1.66, 0.06, 0.5], C.wood, [-0.75, 0.62, D - 0.36]);
    [C.pink, C.mint, C.sky].forEach((color, i) =>
      book(
        solid,
        [0.1, 0.56, 0.42],
        color,
        [-1.28 + i * 0.53, 0.65, D - 0.36],
        [0, Math.PI / 2, 0],
      ),
    );
  });

/** Pens: two pencils hold up a roof that is the cap of a pen. */
const penShop = () =>
  make((solid, glow) => {
    room(solid, C.plaster, C.ink);
    lightWall(glow);
    flatWalls(solid, C.plaster);
    openings(solid, C.ink, C.leaf);
    awning(solid, C.leaf, C.white);
    signBoard(solid);
    pencil(solid, [-2.3, 0, 1.75], 3.1, C.sun, 0.24);
    pencil(solid, [2.3, 0, 1.75], 3.1, C.rose, 0.24);

    // Half of a cap that lies on its side, with the round end to the west.
    const radius = 1.85;
    const cap = new CylinderGeometry(
      radius, radius, 4.1, 32, 1, false, 0, Math.PI,
    );
    cap.rotateZ(Math.PI / 2);
    solid.group([0.15, 2.7, 0], [0, 0, 0], (m) => {
      m.shape(cap, C.blue);
      m.box([4.1, 0.08, 2 * radius], C.ink, [0, 0, 0]);
      const rim = new CylinderGeometry(
        radius + 0.12, radius + 0.12, 0.35, 32, 1, false, 0, Math.PI,
      );
      rim.rotateZ(Math.PI / 2);
      m.group([1.95, 0, 0], [0, 0, 0], (g) => g.shape(rim, C.sun));
      const end = new CylinderGeometry(
        radius * 0.62, radius, 0.6, 32, 1, false, 0, Math.PI,
      );
      end.rotateZ(Math.PI / 2);
      m.group([-2.35, 0, 0], [0, 0, 0], (g) => g.shape(end, C.blueLight));
      // The clip.
      m.group([0, 0, 0], [0.75, 0, 0], (g) =>
        g
          .box([3, 0.12, 0.34], C.sun, [-0.55, radius + 0.24, 0])
          .box([0.2, 0.36, 0.34], C.sun, [-1.95, radius + 0.1, 0])
          .box([0.34, 0.2, 0.4], C.sun, [0.9, radius + 0.14, 0]),
      );
    });
    // Pens in a pot, in the window.
    solid.box([1.66, 0.06, 0.5], C.wood, [-0.75, 0.62, D - 0.36]);
    for (const [x, color] of [[-1.15, C.rose], [-0.35, C.sky]] as const) {
      solid.tube([0.17, 0.14, 0.34], 6, color, [x, 0.82, D - 0.36]);
      [C.blue, C.sun, C.leaf].forEach((ink, i) =>
        solid.box(
          [0.05, 0.44, 0.05],
          ink,
          [x - 0.09 + i * 0.09, 1.12, D - 0.36],
          [0, 0, 0.16 - i * 0.16],
        ),
      );
    }
  });

/** Tools: rulers hold up a large set square. */
const toolShop = () =>
  make((solid, glow) => {
    room(solid, C.plaster, C.leafDark);
    lightWall(glow);
    flatWalls(solid, C.plaster);
    solid.box([4.4, 0.14, 3.5], C.sun, [0, 2.8, 0]);
    openings(solid, C.leafDark, C.rose);
    awning(solid, C.blueLight, C.white);
    signBoard(solid);

    for (const s of [-1, 1]) {
      solid.group([s * 2.15, 0, 1.75], [0, 0, 0], (m) => {
        m.box([0.42, 2.86, 0.1], C.sun, [0, 1.43, 0]);
        for (let i = 1; i < 19; i++) {
          const long = i % 5 === 0;
          m.box([long ? 0.24 : 0.14, 0.022, 0.02], C.ink, [
            s * (0.21 - (long ? 0.12 : 0.07)),
            i * 0.15,
            0.055,
          ]);
        }
      });
    }
    const outer: [number, number][] = [[-2.35, 2.87], [2.35, 2.87], [-2.35, 5.1]];
    const hole: [number, number][] = [
      [-1.75, 3.3],
      [-1.75, 4.12],
      [-0.02, 3.3],
    ];
    wall(solid, outer, C.mint, 0.95, [hole], 0.24);
    for (let i = 1; i < 22; i++) {
      const long = i % 5 === 0;
      const height = long ? 0.24 : 0.14;
      solid.box([0.022, height, 0.02], C.leafDark, [
        -2.25 + i * 0.2,
        2.88 + height / 2,
        1.2,
      ]);
    }
    // An eraser behind it, on the flat roof.
    solid.group([0.9, 3.12, -0.6], [0, 0.35, 0], (m) =>
      m
        .box([1.3, 0.5, 0.7], C.pink, [0, 0, 0])
        .box([0.72, 0.56, 0.76], C.blue, [0.34, 0, 0]),
    );
    solid.box([1.66, 0.06, 0.5], C.wood, [-0.75, 0.62, D - 0.36]);
    solid.box([0.5, 0.3, 0.3], C.blue, [-1.2, 0.8, D - 0.36], [0, 0.3, 0]);
    solid.box([0.3, 0.2, 0.3], C.sun, [-0.6, 0.75, D - 0.36]);
    solid.box([0.1, 0.6, 0.02], C.sun, [-0.25, 0.95, D - 0.36], [0, 0, 0.2]);
  });

/** A wall to 2.75 all around, for the shops with a flat top. */
function flatWalls(solid: PaperModel, color: string) {
  const top: [number, number][] = [
    [W, 2.75],
    [-W, 2.75],
  ];
  wall(solid, [...doorway, ...top], color, D - 0.14, [shopWindow]);
  wall(solid, [[-W, 0], [W, 0], ...top], color, -D);
  for (const s of [-1, 1]) {
    solid.box([0.14, 2.75 - H, 2 * D], color, [
      s * (W - 0.07),
      (2.75 + H) / 2,
      0,
    ]);
  }
}

/** Art supplies: a painter's palette on two pots of paint. */
const artShop = () =>
  make((solid, glow) => {
    room(solid, C.white, C.blue);
    lightWall(glow);
    flatWalls(solid, C.white);
    openings(solid, C.blue, C.rose);
    awning(solid, C.leaf, C.sun);
    signBoard(solid);
    solid.box([4.3, 0.12, 3.3], C.blueLight, [0, 2.8, 0]);

    // Paint that runs down the side walls.
    const paints = [C.rose, C.sun, C.leaf, C.blue, C.orange, C.blueLight];
    for (const s of [-1, 1]) {
      paints.forEach((color, i) => {
        const length = [0.55, 0.3, 0.42, 0.26, 0.5, 0.34][i];
        solid.box([0.06, length, 0.5], color, [
          s * (W + 0.03),
          2.74 - length / 2,
          -1.25 + i * 0.5,
        ]);
      });
    }
    for (const [x, color] of [[-1.15, C.rose], [1.15, C.sun]] as const) {
      solid.tube([0.5, 0.5, 1.1], 8, C.page, [x, 3.4, -0.65]);
      solid.tube([0.56, 0.56, 0.16], 8, color, [x, 3.95, -0.65]);
    }

    const outline: [number, number][] = Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2;
      // The bay at the lower right is where the arm goes.
      const reach = i === 14 ? 0.62 : i === 13 || i === 15 ? 0.88 : 1;
      return [Math.cos(a) * 2.5 * reach, Math.sin(a) * 1.85 * reach];
    });
    const thumb = circle(1.05, -0.72, 0.3);
    solid.group([0, 3.95, 0.1], [-Math.PI / 2 + 0.5, 0, 0], (m) => {
      wall(m, outline, C.wood, 0, [thumb], 0.16);
      const spots: [number, number, number][] = [
        [-1.75, -0.35, 0.36],
        [-1.45, 0.65, 0.42],
        [-0.55, 1.15, 0.38],
        [0.5, 1.15, 0.42],
        [1.45, 0.7, 0.36],
        [-0.75, -0.75, 0.34],
      ];
      spots.forEach(([x, y, r], i) =>
        m.tube(
          [r * 0.8, r, 0.12],
          7,
          paints[i],
          [x, y, 0.22],
          [Math.PI / 2, i, 0],
        ),
      );
      // A brush that lies over it.
      m.group([0.35, 0.05, 0.36], [0, 0, -0.55], (brush) =>
        brush
          .box([2.3, 0.13, 0.13], C.blue, [0.55, 0, 0])
          .box([0.36, 0.17, 0.17], C.line, [-0.75, 0, 0])
          .tube([0.02, 0.13, 0.5], 6, C.rose, [-1.15, 0, 0], [0, 0, Math.PI / 2]),
      );
    });
    // Tubes of paint in the window.
    solid.box([1.66, 0.06, 0.5], C.wood, [-0.75, 0.62, D - 0.36]);
    [C.rose, C.sun, C.leaf, C.blue].forEach((color, i) => {
      const x = -1.35 + i * 0.4;
      solid.box([0.24, 0.42, 0.14], C.white, [x, 0.92, D - 0.36]);
      solid.box([0.25, 0.18, 0.15], color, [x, 0.9, D - 0.36]);
      solid.tube([0.06, 0.06, 0.1], 6, color, [x, 1.17, D - 0.36]);
    });
  });

/** Gifts: the shop is a box with a lid, a ribbon and a bow. */
const giftShop = () =>
  make((solid, glow) => {
    room(solid, C.pink, C.white);
    lightWall(glow);
    flatWalls(solid, C.pink);
    openings(solid, C.white, C.sun);
    awning(solid, C.sky, C.white);
    signBoard(solid);

    solid.box([4.7, 0.62, 3.4], C.rose, [0, 3.06, -0.05]);
    // The ribbon: up the walls and over the lid.
    solid.box([0.5, 0.66, 3.48], C.sun, [0, 3.07, -0.05]);
    solid.box([4.78, 0.66, 0.5], C.sun, [0, 3.07, -0.75]);
    solid.box([4.12, 2.75, 0.44], C.sun, [0, 1.4, -0.95]);
    solid.box([0.44, 2.75, 0.06], C.sun, [0, 1.4, -D - 0.02]);

    const loop: [number, number][] = [
      [0, -0.12],
      [0.75, -0.62],
      [1.4, -0.42],
      [1.55, 0.2],
      [1.15, 0.62],
      [0.5, 0.42],
      [0, 0.12],
    ];
    const inner: [number, number][] = [
      [0.5, -0.1],
      [0.85, -0.3],
      [1.18, -0.2],
      [1.22, 0.12],
      [1.02, 0.32],
      [0.65, 0.18],
    ];
    solid.group([0, 3.95, -0.75], [0, 0, 0], (m) => {
      for (const s of [-1, 1] as const) {
        const side = (points: [number, number][]) =>
          points.map(([x, y]): [number, number] => [s * x, y]);
        m.group([0, 0, 0], [0, -s * 0.25, s * 0.18], (g) =>
          wall(g, side(loop), C.sun, -0.3, [side(inner)], 0.6),
        );
        m.box(
          [0.42, 0.08, 1.5],
          C.sun,
          [s * 0.62, -0.42, 0.85],
          [0.12, s * 0.5, 0],
        );
      }
      m.box([0.5, 0.52, 0.72], C.butter, [0, 0, 0]);
      m.box([0.4, 0.4, 0.4], C.sun, [0, -0.38, 0]);
    });
    // Dots of paper on the lid.
    for (const [x, z] of [[-1.7, 1], [-0.95, 0.2], [1.75, 0.35], [1.05, 1.15]]) {
      solid.tube([0.17, 0.17, 0.05], 7, C.white, [x, 3.39, z]);
    }
    // Small gifts in the window and at the door.
    const gift = (at: Vec3, size: number, color: string, ribbon: string) =>
      solid.group(at, [0, 0.3, 0], (m) =>
        m
          .box([size, size * 0.8, size], color, [0, size * 0.4, 0])
          .box([size * 0.18, size * 0.83, size * 1.03], ribbon, [0, size * 0.415, 0])
          .box([size * 1.03, size * 0.83, size * 0.18], ribbon, [0, size * 0.415, 0])
          .box([size * 0.4, size * 0.2, size * 0.2], ribbon, [0, size * 0.9, 0]),
      );
    solid.box([1.66, 0.06, 0.5], C.wood, [-0.75, 0.62, D - 0.36]);
    gift([-1.25, 0.65, D - 0.36], 0.36, C.blue, C.sun);
    gift([-0.7, 0.65, D - 0.36], 0.44, C.leaf, C.white);
    gift([-0.2, 0.65, D - 0.36], 0.3, C.rose, C.white);
    gift([-1.2, 0, 2.05], 0.7, C.blueLight, C.white);
    gift([-0.5, 0, 2.15], 0.45, C.sun, C.rose);
  });

/** Any other category: one sheet in its color, folded over the walls. */
const plainShop = (color: string) =>
  make((solid, glow) => {
    const angle = 0.6;
    const top = H + W * Math.tan(angle);
    const length = 2.55 / Math.cos(angle);
    room(solid, C.plaster, C.ink);
    lightWall(glow);
    gableWalls(solid, glow, top);
    openings(solid, C.ink, color);
    awning(solid, color, C.white);
    signBoard(solid);
    gableSides(solid, top, angle, (m, s) => tiles(m, s, length, 3.7, color, C.stoneDark));
    ridge(solid, top + 0.16, 3.7, color);
  });

/** The general store: a market stall under striped cloth. */
const generalStore = () =>
  make((solid, glow) => {
    room(solid, C.butter, C.rose);
    lightWall(glow);
    flatWalls(solid, C.butter);
    openings(solid, C.rose, C.blueLight);
    signBoard(solid);
    const strips = 10;
    for (let i = 0; i < strips; i++) {
      const x = -2.4 + (i + 0.5) * 0.48;
      const color = i % 2 ? C.white : C.rose;
      for (const s of [-1, 1]) {
        solid.box(
          [0.48, 0.07, 2.5],
          color,
          [x, 3.28, s * 1.1],
          [s * 0.45, 0, 0],
        );
        solid.box([0.48, 0.3, 0.05], color, [x, 2.62, s * 2.22]);
      }
    }
    for (const x of [-2.3, 2.3]) {
      solid.tube([0.08, 0.08, 2.7], 6, C.wood, [x, 1.35, 2.15]);
    }
    solid.group([-1, 0, 1.95], [0, 0, 0], (m) => {
      m.box([1.5, 0.42, 0.55], C.wood, [0, 0.21, 0]);
      for (let i = 0; i < 6; i++) {
        m.box(
          [0.2, 0.2 + (i % 3) * 0.06, 0.3],
          BOOKS[(i * 3) % BOOKS.length],
          [-0.6 + i * 0.24, 0.5, 0],
          [0, i * 0.3, 0],
        );
      }
    });
  });

const FACADES = {
  sach: once(bookshop),
  "so-tay": once(notebookShop),
  "but-viet": once(penShop),
  "dung-cu-hoc-tap": once(toolShop),
  "hoa-cu": once(artShop),
  "qua-tang": once(giftShop),
  general: once(generalStore),
};
const plain = new Map<string, FacadeModel>();

export function buildFacade(facade: Facade, color: string): FacadeModel {
  if (facade !== "plain") return FACADES[facade]();
  const made = plain.get(color) ?? plainShop(color);
  plain.set(color, made);
  return made;
}

/** The house of the visitor. The study is under the roof. */
export const buildHouse = once(() =>
  make(
    (solid, glow) => {
      const angle = 0.82;
      const top = 3.1 + W * Math.tan(angle);
      const length = 2.6 / Math.cos(angle);
      room(solid, C.pink, C.white);
      lightWall(glow);
      const roof: [number, number][] = [
        [W, 3.1],
        [0, top],
        [-W, 3.1],
      ];
      const study: [number, number][] = [
        [-0.75, 3.15],
        [-0.75, 4.05],
        [0, 4.45],
        [0.75, 4.05],
        [0.75, 3.15],
      ];
      wall(solid, [...doorway, ...roof], C.pink, D - 0.14, [shopWindow, study]);
      wall(solid, [[-W, 0], [W, 0], ...roof], C.pink, -D);
      for (const s of [-1, 1]) {
        solid.box([0.14, 0.75, 2 * D], C.pink, [s * (W - 0.07), 2.75, 0]);
      }
      openings(solid, C.white, C.blue);
      wall(glow, study, C.glow, D - 0.3, [], 0.02);
      solid.box([0.06, 1.2, 0.1], C.white, [0, 3.75, D]);
      solid.box([1.5, 0.06, 0.1], C.white, [0, 3.75, D]);
      // A small balcony with flowers.
      solid.box([1.9, 0.08, 0.55], C.white, [0, 3.06, D + 0.27]);
      for (let i = 0; i < 9; i++) {
        solid.box([0.05, 0.3, 0.05], C.white, [-0.9 + i * 0.225, 3.25, D + 0.5]);
      }
      solid.box([1.9, 0.05, 0.08], C.white, [0, 3.42, D + 0.5]);
      flowers(solid, [0, 3.2, D + 0.36], 1.7);
      solid.box([1.3, 0.09, 0.74], C.tile, [0.97, 2.06, D + 0.35], [0.25, 0, 0]);
      gableSides(solid, top, angle, (m, s) =>
        tiles(m, s, length, 3.7, C.tile, C.tileDark),
      );
      ridge(solid, top + 0.16, 3.7, C.tileDark);
      solid.box([0.5, 1.3, 0.5], C.clay, [1.2, 4.6, -0.6]);
      for (const y of [4.3, 4.6, 4.9]) {
        solid.box([0.53, 0.03, 0.53], C.stone, [1.2, y, -0.6]);
      }
      solid.box([0.66, 0.14, 0.66], C.stone, [1.2, 5.3, -0.6]);
      // The letter box.
      solid.box([0.08, 0.8, 0.08], C.wood, [-2.6, 0.4, 2]);
      solid.box([0.34, 0.26, 0.5], C.red, [-2.6, 0.9, 2]);
      solid.tube([0.17, 0.17, 0.5], 16, C.red, [-2.6, 1.03, 2], [Math.PI / 2, 0, 0]);
      solid.box([0.2, 0.03, 0.02], C.white, [-2.6, 1, 2.26]);
    },
    [0, 2.5, D + 0.11],
    [2.4, 0.47],
  ),
);
