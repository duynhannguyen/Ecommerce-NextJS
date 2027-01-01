import { useEffect, useMemo } from "react";
import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  MeshBasicMaterial,
  PointsMaterial,
} from "three";
import { TOWN_LIGHT } from "@/lib/town/colors";
import { TOWN } from "@/lib/town/map";
import { once, type Vec3 } from "../models/paper-model";

/** The light of a street lamp on the ground: bright in the middle. */
const pool = once(() => {
  const made = new CircleGeometry(3.4, 32).rotateX(-Math.PI / 2);
  const warm = new Color(TOWN_LIGHT.halo).multiplyScalar(0.42);
  const { count } = made.attributes.position;
  const colors = new Float32Array(count * 3);
  colors.set(warm.toArray());
  made.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return made;
});
const POOL = new MeshBasicMaterial({
  vertexColors: true,
  blending: AdditiveBlending,
  transparent: true,
  depthWrite: false,
  fog: false,
});

/** The warm air around each lamp at night, and the light below them. */
export default function Halos({ at }: { at: Vec3[] }) {
  const geometry = useMemo(() => {
    const made = new BufferGeometry();
    made.setAttribute("position", new Float32BufferAttribute(at.flat(), 3));
    return made;
  }, [at]);
  const material = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const context = canvas.getContext("2d")!;
    const glow = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, "rgba(255,255,255,1)");
    glow.addColorStop(0.18, "rgba(255,255,255,0.6)");
    glow.addColorStop(0.5, "rgba(255,255,255,0.16)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = glow;
    context.fillRect(0, 0, 64, 64);
    return new PointsMaterial({
      map: new CanvasTexture(canvas),
      color: new Color(TOWN_LIGHT.halo),
      size: 3,
      opacity: 0.8,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      fog: false,
    });
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(
    () => () => {
      material.map?.dispose();
      material.dispose();
    },
    [material],
  );
  return (
    <>
      <points geometry={geometry} material={material} raycast={() => null} />
      {TOWN.lamps.map(({ x, z }) => (
        <mesh
          key={`${x}/${z}`}
          geometry={pool()}
          material={POOL}
          position={[x, 0.045, z]}
          raycast={() => null}
        />
      ))}
    </>
  );
}
