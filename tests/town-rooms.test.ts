import type { BufferGeometry } from "three";
import { expect, test } from "vitest";
import { roomModel } from "@/components/town/models/rooms";
import { TOWN_COLORS } from "@/lib/town/colors";
import { nearest } from "@/lib/town/interactions";
import {
  AT_BACK,
  AT_FRONT,
  keeperPlace,
  layoutRooms,
  ROOM_PLANS,
} from "@/lib/town/rooms";
import type { Facade } from "@/lib/town/shops";
import { roomSpots } from "@/lib/town/stock";
import { inside, many, unreachable } from "./helpers/town";

const FACADES = Object.keys(ROOM_PLANS) as Facade[];
/** No products, a few, a full room with a door to the next one. */
const COUNTS = [0, 14, 35, 61];
const ROOMS = FACADES.flatMap((facade) =>
  COUNTS.map((count) => ({
    facade,
    count,
    room: layoutRooms(many(count), facade)[0],
  })),
);

test.each(ROOMS)(
  "tiệm $facade với $count món: đi tới được mọi món, chủ tiệm và cửa",
  ({ room }) => {
    const { stand, at } = keeperPlace(room.counter);
    const targets = [
      ...room.slots.map((slot) => slot.stand),
      stand,
      AT_FRONT,
      ...(room.next ? [room.next, AT_BACK] : []),
    ];
    expect(unreachable(room, room.exit, targets)).toEqual([]);
    expect(inside(room.bounds, at)).toBe(true);
    expect(room.boxes.some((box) => inside(box, at))).toBe(false);
  },
);

test.each(ROOMS)(
  "tiệm $facade với $count món: đứng ở đâu thì được hỏi đúng thứ ở đó",
  ({ room }) => {
    for (const { at, interaction } of roomSpots(room, {})) {
      expect(nearest(at, roomSpots(room, {}))).toEqual(interaction);
    }
  },
);

test.each(FACADES)("tiệm %s: không có hai vật nào đè lên nhau", (facade) => {
  for (const count of COUNTS) {
    const { boxes } = layoutRooms(many(count), facade)[0];
    boxes.forEach((a, i) =>
      boxes.slice(i + 1).forEach((b) => {
        const apart =
          a.minX >= b.maxX ||
          b.minX >= a.maxX ||
          a.minZ >= b.maxZ ||
          b.minZ >= a.maxZ;
        expect(apart, JSON.stringify([count, a, b])).toBe(true);
      }),
    );
  }
});

test("mỗi tiệm có một sơ đồ riêng", () => {
  const plans = FACADES.map((facade) => JSON.stringify(ROOM_PLANS[facade]));
  expect(new Set(plans).size).toBe(FACADES.length);
});

test("phòng giống nhau chỉ dựng một lần; thêm kệ thì dựng lại", () => {
  const model = (count: number) =>
    roomModel(layoutRooms(many(count), "sach")[0], TOWN_COLORS.sky);
  expect(model(14)).toBe(model(15));
  expect(model(14)).not.toBe(model(21));
});

const triangles = (geometry: BufferGeometry) => geometry.index!.count / 3;

test.each(ROOMS)(
  "tiệm $facade với $count món: đủ nhẹ, trong phòng, không che khách",
  ({ room }) => {
    const { shell, things } = roomModel(room, TOWN_COLORS.sky);
    expect(triangles(shell) + triangles(things)).toBeLessThan(70000);
    const { position } = things.attributes;
    for (let i = 0; i < position.count; i++) {
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
      const where = `${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}`;
      // Inside the walls, and nothing under the floor.
      if (Math.abs(x) > 7.02 || z < -6.02 || z > 6.02 || y < -0.02 || y > 3.45)
        throw new Error(`outside: ${where}`);
      // The camera is at the south and looks down. High things stand at a wall.
      const atWall = Math.abs(x) > 5.9 || z < -4.6;
      if (!atWall && y > 1.75) throw new Error(`too high: ${where}`);
    }
  },
);
