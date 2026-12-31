import type { Rect, Vec2 } from "./shelves";

/** The size of the visitor on the ground. */
export const RADIUS = 0.35;
/** Units per second. */
export const SPEED = 4.5;
/** The longest way in one call: a late frame must not move someone far. */
const MAX_STEP = 2;

export type World = { bounds: Rect; boxes: Rect[] };

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const touches = (box: Rect, x: number, z: number) =>
  x > box.minX - RADIUS &&
  x < box.maxX + RADIUS &&
  z > box.minZ - RADIUS &&
  z < box.maxZ + RADIUS;

/** Walks from `from` by `delta`. A wall stops only the part that goes into it. */
export function move(from: Vec2, delta: Vec2, { bounds, boxes }: World): Vec2 {
  const length = Math.hypot(delta.x, delta.z);
  if (length === 0) return from;
  const walked = Math.min(length, MAX_STEP);
  const steps = Math.ceil(walked / (RADIUS / 2));
  const dx = (delta.x / length) * (walked / steps);
  const dz = (delta.z / length) * (walked / steps);
  let { x, z } = from;
  for (let step = 0; step < steps; step++) {
    const nextX = clamp(x + dx, bounds.minX + RADIUS, bounds.maxX - RADIUS);
    x = slide(x, nextX, boxes, (value) => [value, z]);
    const nextZ = clamp(z + dz, bounds.minZ + RADIUS, bounds.maxZ - RADIUS);
    z = slide(z, nextZ, boxes, (value) => [x, value]);
  }
  return { x, z };
}

const ARRIVED = 0.08;

/** One frame of the straight way to a click. A wall in between still stops. */
export function walkTo(
  from: Vec2,
  target: Vec2,
  seconds: number,
  world: World,
): { at: Vec2; arrived: boolean } {
  const x = target.x - from.x;
  const z = target.z - from.z;
  const distance = Math.hypot(x, z);
  if (distance < ARRIVED) return { at: from, arrived: true };
  // Not past the target in a long frame.
  const share = Math.min(1, (SPEED * seconds) / distance);
  const at = move(from, { x: x * share, z: z * share }, world);
  const left = Math.hypot(target.x - at.x, target.z - at.z);
  return { at, arrived: left < ARRIVED };
}

/** The value nearest to `to` that touches no box, on the way from `from`. */
function slide(
  from: number,
  to: number,
  boxes: Rect[],
  point: (value: number) => [number, number],
): number {
  const free = (value: number) =>
    !boxes.some((box) => touches(box, ...point(value)));
  if (free(to)) return to;
  let good = from;
  let bad = to;
  for (let i = 0; i < 6; i++) {
    const middle = (good + bad) / 2;
    if (free(middle)) good = middle;
    else bad = middle;
  }
  return good;
}

/** The straight way from `a` to `b` goes over the box. */
export function crosses(a: Vec2, b: Vec2, box: Rect): boolean {
  let enter = 0;
  let leave = 1;
  for (const [from, to, min, max] of [
    [a.x, b.x, box.minX, box.maxX],
    [a.z, b.z, box.minZ, box.maxZ],
  ]) {
    const way = to - from;
    if (way === 0) {
      if (from < min || from > max) return false;
      continue;
    }
    const first = (min - from) / way;
    const second = (max - from) / way;
    enter = Math.max(enter, Math.min(first, second));
    leave = Math.min(leave, Math.max(first, second));
  }
  return enter < leave;
}

/** `KeyboardEvent.code`: the place of a key, the same with Telex or Caps Lock. */
const KEYS: Record<string, Vec2> = {
  KeyW: { x: 0, z: -1 },
  ArrowUp: { x: 0, z: -1 },
  KeyS: { x: 0, z: 1 },
  ArrowDown: { x: 0, z: 1 },
  KeyA: { x: -1, z: 0 },
  ArrowLeft: { x: -1, z: 0 },
  KeyD: { x: 1, z: 0 },
  ArrowRight: { x: 1, z: 0 },
};

export const isMoveKey = (code: string) => Object.hasOwn(KEYS, code);

/** The direction of the pressed keys, with length 1 or 0. */
export function keyVector(codes: ReadonlySet<string>): Vec2 {
  let x = 0;
  let z = 0;
  codes.forEach((code) => {
    if (!isMoveKey(code)) return;
    x += KEYS[code].x;
    z += KEYS[code].z;
  });
  // W and the up arrow together are not faster.
  const length = Math.hypot(x, z);
  return length === 0 ? { x: 0, z: 0 } : { x: x / length, z: z / length };
}

/** From "up on the screen" to the ground. At yaw 0 the camera looks at -z. */
export function worldDirection({ x, z }: Vec2, cameraYaw: number): Vec2 {
  const sin = Math.sin(cameraYaw);
  const cos = Math.cos(cameraYaw);
  return { x: x * cos + z * sin, z: z * cos - x * sin };
}
