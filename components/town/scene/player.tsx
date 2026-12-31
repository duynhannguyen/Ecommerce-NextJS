import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import type { Group, Mesh } from "three";
import { basketLevel } from "@/lib/town/character";
import { move, SPEED, worldDirection, type World } from "@/lib/town/movement";
import type { Interaction } from "@/lib/town/interactions";
import type { Vec2 } from "@/lib/town/shelves";
import { cartCount, useCartStore } from "@/lib/client-store";
import { buildBasket, buildCharacter } from "../models/characters";
import { PAPER_MATERIAL } from "../models/paper-model";
import { useTown } from "../store";
import type { Controls } from "./use-controls";

/** A frame after a long pause counts as this many seconds at most. */
const MAX_FRAME = 0.1;
/** Without progress for this long, a click asked for a place behind a wall. */
const GIVE_UP = 0.5;
const ARRIVED = 0.08;

export default function Player({
  world,
  controls,
  position,
  onArrive,
}: {
  world: World;
  controls: MutableRefObject<Controls>;
  /** Where the visitor is. The camera and the prompts read it. */
  position: MutableRefObject<Vec2>;
  /** The visitor reached the thing that was clicked. */
  onArrive(interaction: Interaction): void;
}) {
  const at = useTown((state) => state.at);
  const facing = useTown((state) => state.facing);
  const look = useTown((state) => state.look);
  const level = useCartStore((state) => basketLevel(cartCount(state)));
  const model = useMemo(() => buildCharacter(look), [look]);
  const root = useRef<Group>(null);
  const body = useRef<Group>(null);
  const legs = useRef<(Mesh | null)[]>([]);
  const walk = useRef({ phase: 0, amount: 0, stuck: 0 });

  // A new scene, or another place in it.
  useEffect(() => {
    position.current = at;
    controls.current.target = null;
    root.current?.position.set(at.x, 0, at.z);
    if (root.current) root.current.rotation.y = facing;
  }, [at, facing, position, controls]);

  useFrame((_, delta) => {
    const group = root.current;
    if (!group) return;
    const seconds = Math.min(delta, MAX_FRAME);
    const { current } = controls;
    const from = position.current;

    let way = worldDirection(current.direction(), current.yaw);
    let step = Math.hypot(way.x, way.z) * SPEED * seconds;
    const { target } = current;
    if (step > 0) {
      current.target = null;
    } else if (target) {
      const x = target.x - from.x;
      const z = target.z - from.z;
      const distance = Math.hypot(x, z);
      if (distance < ARRIVED) {
        current.target = null;
        if (current.then) onArrive(current.then);
      } else {
        way = { x: x / distance, z: z / distance };
        step = Math.min(distance, SPEED * seconds);
      }
    }

    const to =
      step > 0
        ? move(from, { x: way.x * SPEED * seconds, z: way.z * SPEED * seconds }, world)
        : from;
    // The last step to a click must not go past it.
    const next = target && current.target && step < SPEED * seconds ? target : to;
    const moved = Math.hypot(next.x - from.x, next.z - from.z);
    position.current = next;
    group.position.set(next.x, 0, next.z);

    const { current: gait } = walk;
    const walking = moved > SPEED * seconds * 0.1;
    if (current.target) {
      gait.stuck = walking ? 0 : gait.stuck + seconds;
      if (gait.stuck > GIVE_UP) current.target = null;
    } else {
      gait.stuck = 0;
    }

    if (step > 0) {
      const wanted = Math.atan2(way.x, way.z);
      const turn = Math.atan2(
        Math.sin(wanted - group.rotation.y),
        Math.cos(wanted - group.rotation.y),
      );
      group.rotation.y += turn * (1 - Math.exp(-14 * seconds));
    }
    current.heading = group.rotation.y;
    gait.phase += seconds * 11;
    gait.amount += ((walking ? 1 : 0) - gait.amount) * (1 - Math.exp(-12 * seconds));
    const swing = Math.sin(gait.phase) * 0.75 * gait.amount;
    legs.current.forEach((leg, i) => leg && (leg.rotation.x = i ? -swing : swing));
    if (body.current) {
      body.current.position.y =
        Math.abs(Math.cos(gait.phase)) * 0.05 * gait.amount;
    }
  });

  return (
    <group ref={root}>
      <group ref={body}>
        <mesh geometry={model.body} material={PAPER_MATERIAL} castShadow />
        <mesh
          geometry={buildBasket(level)}
          material={PAPER_MATERIAL}
          position={[-0.43, 0.34, 0.2]}
          castShadow
        />
      </group>
      {[-1, 1].map((side, i) => (
        <mesh
          key={side}
          ref={(mesh) => {
            legs.current[i] = mesh;
          }}
          geometry={model.leg}
          material={PAPER_MATERIAL}
          position={[side * model.hip.x, model.hip.y, 0]}
          castShadow
        />
      ))}
    </group>
  );
}
