import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type MutableRefObject } from "react";
import { Object3D, type DirectionalLight, type PointLight } from "three";
import { TOWN_LIGHT } from "@/lib/town/colors";
import type { Vec2 } from "@/lib/town/shelves";

const SUN = { x: 7, y: 13, z: 9 };
const VIEW = 15;

/**
 * Day in the light theme, night in the dark one. The only shadow follows the
 * visitor. At night the visitor carries a warm light.
 */
export default function Lights({
  night,
  indoors,
  shadows,
  position,
}: {
  night: boolean;
  /** A shop is bright, also at night. */
  indoors: boolean;
  shadows: boolean;
  position: MutableRefObject<Vec2>;
}) {
  const sun = useRef<DirectionalLight>(null);
  const lantern = useRef<PointLight>(null);
  const target = useMemo(() => new Object3D(), []);

  useFrame(() => {
    // Whole steps: with each small move the edges of the shadows would shake.
    const x = Math.round(position.current.x);
    const z = Math.round(position.current.z);
    sun.current?.position.set(x + SUN.x, SUN.y, z + SUN.z);
    target.position.set(x, 0, z);
    lantern.current?.position.set(
      position.current.x,
      3.2,
      position.current.z + 0.6,
    );
  });

  const { sky, above, below, sun: beam } = TOWN_LIGHT[night ? "night" : "day"];
  const { indoors: room, lantern: flame } = TOWN_LIGHT;
  return (
    <>
      <color attach="background" args={[sky]} />
      <hemisphereLight
        args={
          indoors
            ? [room.above, room.below, night ? 1.5 : 2.3]
            : [above, below, night ? 0.95 : 2]
        }
      />
      <primitive object={target} />
      <directionalLight
        ref={sun}
        target={target}
        color={beam}
        intensity={night ? 0.8 : 2.1}
        castShadow={shadows}
        shadow-mapSize={[2048, 2048]}
        shadow-normalBias={0.04}
        shadow-camera-left={-VIEW}
        shadow-camera-right={VIEW}
        shadow-camera-top={VIEW}
        shadow-camera-bottom={-VIEW}
        shadow-camera-near={1}
        shadow-camera-far={45}
      />
      {night && (
        <pointLight
          ref={lantern}
          color={flame}
          intensity={9}
          distance={12}
          decay={1.4}
        />
      )}
    </>
  );
}
