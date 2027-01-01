import { Matrix4, Vector3, type Mesh, type Object3D } from "three";
import { TOWN } from "@/lib/town/map";
import { ROOM_BOUNDS } from "@/lib/town/shelves";
import { SUN } from "./sky";

/** What stands there reaches this much over the edge, and this high. */
const PLACES = {
  street: { bounds: TOWN.bounds, over: 3, high: 6 },
  // The study room is smaller than a shop, and in the same place.
  room: { bounds: ROOM_BOUNDS, over: 0.5, high: 3.4 },
};

/**
 * Where the sun stands to see a whole place at once, and the edges of what it
 * sees. Then the shadows do not depend on where the visitor is.
 */
export function sunView(place: keyof typeof PLACES) {
  const { bounds, over, high } = PLACES[place];
  const way = new Vector3(SUN.x, SUN.y, SUN.z).normalize();
  const turn = new Matrix4()
    .lookAt(way, new Vector3(), new Vector3(0, 1, 0))
    .invert();
  const low = new Vector3(Infinity, Infinity, Infinity);
  const top = low.clone().negate();
  const corner = new Vector3();
  for (const x of [bounds.minX - over, bounds.maxX + over]) {
    for (const z of [bounds.minZ - over, bounds.maxZ + over]) {
      for (const y of [-0.1, high]) {
        corner.set(x, y, z).applyMatrix4(turn);
        low.min(corner);
        top.max(corner);
      }
    }
  }
  const position = way.multiplyScalar(top.z + 2).toArray();
  return {
    position,
    camera: {
      left: low.x,
      right: top.x,
      top: top.y,
      bottom: low.y,
      near: 1,
      far: 60,
    },
  };
}

/**
 * Tells whether something that throws a shadow came, went, moved or changed
 * its shape since the last time. Only then the shadows need a new drawing.
 * What moves all the time must not throw one: see `SoftShade`.
 */
export function shadowWatch(): (scene: Object3D) => boolean {
  const known: number[] = [];
  let count = 0;
  let changed = false;
  const note = (value: number) => {
    if (known[count] !== value) {
      known[count] = value;
      changed = true;
    }
    count++;
  };
  const visit = (thing: Object3D) => {
    if (!thing.visible) return;
    if (thing.castShadow) {
      note(thing.id);
      const { geometry } = thing as Mesh;
      if (geometry) {
        note(geometry.id);
        note((geometry.attributes.position as { version: number }).version);
      }
      thing.matrixWorld.elements.forEach(note);
    }
    thing.children.forEach(visit);
  };
  return (scene) => {
    count = 0;
    changed = false;
    visit(scene);
    if (known.length !== count) {
      known.length = count;
      changed = true;
    }
    return changed;
  };
}
