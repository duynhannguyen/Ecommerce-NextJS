import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";
import { CRANE_SPOTS } from "@/lib/town/cranes";
import type { Interaction } from "@/lib/town/interactions";
import type { Vec2 } from "@/lib/town/shelves";
import { PAPER_MATERIAL } from "../models/paper-model";
import { PROPS } from "../models/props";
import { calm } from "./calm";
import { GLOW } from "./building";
import { isClick } from "./product-shelf";
import SoftShade from "./soft-shade";

/** The cranes of the day that are still there. They float over the grass. */
export default function Cranes({
  spots,
  night,
  goTo,
}: {
  spots: number[];
  night: boolean;
  goTo(at: Vec2, then?: Interaction): void;
}) {
  const group = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (calm()) return;
    const time = clock.elapsedTime;
    group.current?.children.forEach((crane, i) => {
      crane.position.y = 0.75 + Math.sin(time * 2 + i) * 0.1;
      crane.rotation.y = time * 0.6 + i;
    });
  });
  return (
    <>
      <group ref={group}>
        {spots.map((spot) => {
          const { x, z } = CRANE_SPOTS[spot];
          return (
            <mesh
              key={spot}
              geometry={PROPS.crane()}
              // They shine at night: white paper in the dark is hard to see.
              material={night ? GLOW : PAPER_MATERIAL}
              position={[x, 0.75, z]}
              scale={0.7}
              onClick={(event) => {
                if (!isClick(event)) return;
                event.stopPropagation();
                goTo({ x, z }, { kind: "crane", spot });
              }}
            />
          );
        })}
      </group>
      {spots.map((spot) => (
        <SoftShade key={spot} {...CRANE_SPOTS[spot]} size={0.45} />
      ))}
    </>
  );
}
