import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, type MutableRefObject } from "react";
import { Vector3 } from "three";
import type { Vec2 } from "@/lib/town/shelves";
import type { Controls } from "./use-controls";

const TURN_SPEED = 1.8;
const LOOK_AT_HEIGHT = 1;

const calm = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Behind and above the visitor. */
export default function FollowCamera({
  controls,
  position,
  distance = 9,
  height = 6,
  sceneKey,
}: {
  controls: MutableRefObject<Controls>;
  position: MutableRefObject<Vec2>;
  distance?: number;
  height?: number;
  /** In a new scene the camera starts at its place, without a flight. */
  sceneKey: string;
}) {
  const camera = useThree((state) => state.camera);
  const jump = useRef(true);
  const seen = useRef(new Vector3());
  const wanted = useRef(new Vector3());

  useEffect(() => {
    jump.current = true;
  }, [sceneKey]);

  useFrame(({ size }, delta) => {
    const { current } = controls;
    const seconds = Math.min(delta, 0.1);
    current.yaw += current.turn() * TURN_SPEED * seconds;
    // A narrow screen shows less to the sides: step back.
    const back = size.width < size.height ? 1.25 : 1;
    const { x, z } = position.current;
    const share =
      jump.current || calm() ? 1 : 1 - Math.exp(-6 * seconds);
    jump.current = false;
    wanted.current.set(x, LOOK_AT_HEIGHT, z);
    seen.current.lerp(wanted.current, share);
    camera.position.set(
      seen.current.x + Math.sin(current.yaw) * distance * back,
      height * back,
      seen.current.z + Math.cos(current.yaw) * distance * back,
    );
    camera.lookAt(seen.current);
  });
  return null;
}
