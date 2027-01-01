import { Float32BufferAttribute, MeshBasicMaterial, RingGeometry } from "three";
import { TOWN_COLORS } from "@/lib/town/colors";
import { once } from "../models/paper-model";

/** A round patch: dark in the middle, and nothing at its edge. */
const patch = once(() => {
  const made = new RingGeometry(0, 1, 24, 5).rotateX(-Math.PI / 2);
  const { position } = made.attributes;
  const colors = new Float32Array(position.count * 4).fill(1);
  for (let i = 0; i < position.count; i++) {
    const far = Math.min(1, Math.hypot(position.getX(i), position.getZ(i)));
    colors[i * 4 + 3] = (1 - far * far) ** 2;
  }
  made.setAttribute("color", new Float32BufferAttribute(colors, 4));
  return made;
});
const SHADE = new MeshBasicMaterial({
  color: TOWN_COLORS.ink,
  vertexColors: true,
  transparent: true,
  opacity: 0.5,
  depthWrite: false,
});

/**
 * The shadow of something that moves. The sun draws its shadows once, so they
 * cannot follow. It lies over the rugs and over the light of the lamps.
 */
export default function SoftShade({
  x = 0,
  z = 0,
  size,
}: {
  x?: number;
  z?: number;
  size: number;
}) {
  return (
    <mesh
      geometry={patch()}
      material={SHADE}
      position={[x, 0.055, z]}
      scale={size}
      renderOrder={1}
      raycast={() => null}
    />
  );
}
