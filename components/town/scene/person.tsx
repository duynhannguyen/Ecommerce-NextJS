import { useEffect, useMemo } from "react";
import type { Look } from "@/lib/town/character";
import { TOWN_COLORS } from "@/lib/town/colors";
import type { Vec2 } from "@/lib/town/shelves";
import { buildCharacter } from "../models/characters";
import { PAPER_MATERIAL } from "../models/paper-model";
import { signTexture } from "../models/sign";
import { isClick } from "./product-shelf";

/** Someone who stands still: a shopkeeper or the neighbour. */
export default function Person({
  at,
  rotationY,
  look,
  mark = null,
  onPick,
}: {
  at: Vec2;
  rotationY: number;
  look: Look;
  /** One letter over the head: this person has something to say. */
  mark?: string | null;
  onPick(): void;
}) {
  const model = buildCharacter(look);
  const texture = useMemo(
    () =>
      mark
        ? signTexture(mark, { paper: TOWN_COLORS.sun, ink: TOWN_COLORS.ink }, 1)
        : null,
    [mark],
  );
  useEffect(() => () => texture?.dispose(), [texture]);
  return (
    <group
      position={[at.x, 0, at.z]}
      rotation-y={rotationY}
      onClick={(event) => {
        if (!isClick(event)) return;
        event.stopPropagation();
        onPick();
      }}
    >
      <mesh geometry={model.body} material={PAPER_MATERIAL} castShadow />
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          geometry={model.leg}
          material={PAPER_MATERIAL}
          position={[side * model.hip.x, model.hip.y, 0]}
        />
      ))}
      {texture && (
        <sprite position={[0, 2.05, 0]} scale={[0.5, 0.5, 1]}>
          <spriteMaterial map={texture} toneMapped={false} />
        </sprite>
      )}
    </group>
  );
}
