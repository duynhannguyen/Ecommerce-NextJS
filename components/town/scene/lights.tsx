import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type MutableRefObject } from "react";
import type { DirectionalLight, PointLight } from "three";
import { TOWN_LIGHT } from "@/lib/town/colors";
import type { Vec2 } from "@/lib/town/shelves";
import { shadowWatch, sunView } from "./still-shadow";

const SHADOW: [number, number] = [2048, 2048];

/**
 * Day in the light theme, night in the dark one. The sun draws its shadows
 * once for the whole place, and again only after a change there. At night the
 * visitor carries a warm light.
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
  const place = indoors ? "room" : "street";
  const view = useMemo(() => sunView(place), [place]);
  const changed = useMemo(shadowWatch, []);

  useFrame(({ scene }) => {
    if (sun.current && shadows && changed(scene)) {
      sun.current.shadow.needsUpdate = true;
    }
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
      <directionalLight
        // The camera of a shadow does not follow new limits by itself.
        key={place}
        ref={sun}
        position={view.position}
        color={look.sun}
        intensity={indoors ? (night ? 1 : 1.9) : look.beam}
        castShadow={shadows}
        shadow-autoUpdate={false}
        shadow-mapSize={SHADOW}
        shadow-normalBias={0.05}
        shadow-bias={-0.0004}
        shadow-radius={3}
        shadow-camera-left={view.camera.left}
        shadow-camera-right={view.camera.right}
        shadow-camera-top={view.camera.top}
        shadow-camera-bottom={view.camera.bottom}
        shadow-camera-near={view.camera.near}
        shadow-camera-far={view.camera.far}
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
