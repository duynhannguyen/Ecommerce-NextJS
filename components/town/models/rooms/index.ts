import type { BufferGeometry } from "three";
import { TOWN_COLORS as C } from "@/lib/town/colors";
import { ROOM_BOUNDS, type Room } from "@/lib/town/rooms";
import type { Facade } from "@/lib/town/shops";
import { once, PaperModel, type Vec3 } from "../paper-model";
import { butViet } from "./but-viet";
import { dungCuHocTap } from "./dung-cu-hoc-tap";
import { general } from "./general";
import { hoaCu } from "./hoa-cu";
import type { RoomLook, Side } from "./kit";
import { plain } from "./plain";
import { quaTang } from "./qua-tang";
import { sach } from "./sach";
import { soTay } from "./so-tay";

const LOOKS: Record<Facade, RoomLook> = {
  sach,
  "so-tay": soTay,
  "but-viet": butViet,
  "dung-cu-hoc-tap": dungCuHocTap,
  "hoa-cu": hoaCu,
  "qua-tang": quaTang,
  plain,
  general,
};

/** What stands more than once in a room: the same model, with its shade. */
const piece = (draw: (m: PaperModel) => void) =>
  once(() => {
    const m = new PaperModel();
    draw(m);
    return m.shade({ cell: 0.1, reach: 0.9, split: 0.65 }).build();
  });
const PIECES = Object.fromEntries(
  Object.entries(LOOKS).map(([facade, look]) => [
    facade,
    {
      shelf: piece(look.shelf),
      table: piece(look.table),
      counter: piece(look.counter),
    },
  ]),
) as Record<Facade, Record<"shelf" | "table" | "counter", () => BufferGeometry>>;

const turned = (rotationY: number): Vec3 => [0, rotationY, 0];

type RoomModel = { shell: BufferGeometry; things: BufferGeometry };

/**
 * The inside of a shop: the floor with the walls, and what stands there. Only
 * the second one throws a shadow. The walls would make the whole room dark.
 */
function build(room: Room, color: string): RoomModel {
  const { minX, maxX, minZ, maxZ } = ROOM_BOUNDS;
  const w = maxX - minX;
  const d = maxZ - minZ;
  const look = LOOKS[room.facade];
  const pieces = PIECES[room.facade];

  const decor = new PaperModel();
  room.spare.forEach((shelf, i) => {
    const { center, rotationY } = shelf;
    decor.group([center.x, 0, center.z], turned(rotationY), (g) =>
      look.spare(g, i, shelf),
    );
  });
  look.decor(decor, room);
  if (room.next) {
    decor.box([1.3, 2.3, 0.06], C.blue, [0, 1.15, minZ + 0.04]);
    decor.box([1.02, 2.02, 0.06], C.sun, [0, 1.08, minZ + 0.07]);
    decor.box([0.08, 0.16, 0.1], C.ink, [0.36, 1.05, minZ + 0.12]);
  }
  decor.shade({ cell: 0.12, reach: 0.9, split: 0.8 });

  const things = new PaperModel();
  things.add(decor.build(), [0, 0, 0]);
  room.shelves.forEach(({ center, rotationY, table }) =>
    things.add(
      (table ? pieces.table : pieces.shelf)(),
      [center.x, 0, center.z],
      turned(rotationY),
    ),
  );
  const { center, rotationY } = room.counter;
  // The keeper is behind it, and the visitor sees its front.
  things.add(pieces.counter(), [center.x, 0, center.z], turned(rotationY));

  const shell = new PaperModel();
  look.floor(shell, w, d);
  const wall = (long: number, at: Vec3, turn: number, side: Side) =>
    shell.group(at, turned(turn), (g) => look.wall(g, long, side, color));
  wall(w, [0, 0, minZ], 0, "north");
  wall(d, [minX, 0, 0], Math.PI / 2, "west");
  wall(d, [maxX, 0, 0], -Math.PI / 2, "east");
  // The mat at the door to the street.
  shell.box([1.8, 0.03, 0.8], C.tile, [0, 0.014, maxZ - 0.55]);
  shell.box([1.6, 0.034, 0.6], C.blueLight, [0, 0.016, maxZ - 0.55]);
  shell.shade({ cell: 0.14, reach: 1, split: 0.75, dark: 0.42, by: things });
  // Below the floor. Without shade, because that cuts it into many triangles.
  shell.box([w + 0.3, 0.3, d + 0.3], C.trunk, [0, -0.26, 0]);
  shell.box([w + 0.7, 0.24, d + 0.7], C.stoneDark, [0, -0.52, 0]);
  return { shell: shell.build(), things: things.build() };
}

const made = new Map<string, RoomModel>();

/** Keeps each room: a visitor goes in and out, and building one takes time. */
export function roomModel(room: Room, color: string): RoomModel {
  const key = [room.facade, room.shelves.length, !!room.next, color].join();
  const model = made.get(key) ?? build(room, color);
  made.set(key, model);
  return model;
}
