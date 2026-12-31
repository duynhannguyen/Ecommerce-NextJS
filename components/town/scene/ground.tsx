import type { BufferGeometry } from "three";
import type { Vec2 } from "@/lib/town/shelves";
import { PAPER_MATERIAL } from "../models/paper-model";
import { isClick } from "./product-shelf";

/** A click on the ground walks there. */
export default function Ground({
  geometry,
  goTo,
}: {
  geometry: BufferGeometry;
  goTo(at: Vec2): void;
}) {
  return (
    <mesh
      geometry={geometry}
      material={PAPER_MATERIAL}
      receiveShadow
      onClick={(event) => {
        if (isClick(event)) goTo({ x: event.point.x, z: event.point.z });
      }}
    />
  );
}
