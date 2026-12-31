import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type MutableRefObject } from "react";
import { Object3D, type DirectionalLight, type PointLight } from "three";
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
      2.2,
      position.current.z + 0.6,
    );
  });

  return (
    <>
      <color attach="background" args={[night ? "#0e1638" : "#c5e2ff"]} />
      <hemisphereLight
        args={
          indoors
            ? ["#ffffff", "#fff1d6", night ? 1.5 : 2.3]
            : night
              ? ["#8fa2ff", "#1b2550", 0.95]
              : ["#ffffff", "#dff0e4", 2]
        }
      />
      <primitive object={target} />
      <directionalLight
        ref={sun}
        target={target}
        color={night ? "#a9b9ff" : "#fff3d6"}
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
        <pointLight ref={lantern} color="#ffc56b" intensity={26} distance={11} decay={1.6} />
      )}
    </>
  );
}
