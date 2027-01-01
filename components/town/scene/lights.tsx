import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type MutableRefObject } from "react";
import { Object3D, type DirectionalLight, type PointLight } from "three";
import { TOWN_LIGHT } from "@/lib/town/colors";
import type { Vec2 } from "@/lib/town/shelves";
import { SUN } from "./sky";

/** How far from the visitor things still throw a shadow. */
const VIEW = 22;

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
  const view = indoors ? 11 : VIEW;
  // A phone has small pixels, and less power.
  const [size] = useMemo(
    () => (window.matchMedia("(pointer: coarse)").matches ? [2048] : [4096]),
    [],
  );

  useFrame(() => {
    // Whole steps: with each small move the edges of the shadows would shake.
    const x = Math.round(position.current.x);
    const z = Math.round(position.current.z) - (indoors ? 0 : 5);
    sun.current?.position.set(x + SUN.x, SUN.y, z + SUN.z);
    target.position.set(x, 0, z);
    lantern.current?.position.set(
      position.current.x,
      3.2,
      position.current.z + 0.6,
    );
  });

  const look = TOWN_LIGHT[night ? "night" : "day"];
  const { indoors: room, lantern: flame } = TOWN_LIGHT;
  return (
    <>
      {indoors && <color attach="background" args={[look.middle]} />}
      <hemisphereLight
        args={
          indoors
            ? [room.above, room.below, night ? 1.9 : 2.5]
            : [look.above, look.below, look.sky]
        }
      />
      <primitive object={target} />
      <directionalLight
        // The camera of a shadow does not follow new limits by itself.
        key={view}
        ref={sun}
        target={target}
        color={look.sun}
        intensity={indoors ? (night ? 1 : 1.9) : look.beam}
        castShadow={shadows}
        shadow-mapSize={[size, size]}
        shadow-normalBias={0.05}
        shadow-bias={-0.0004}
        shadow-radius={3}
        shadow-camera-left={-view}
        shadow-camera-right={view}
        shadow-camera-top={view}
        shadow-camera-bottom={-view}
        shadow-camera-near={1}
        shadow-camera-far={60}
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
