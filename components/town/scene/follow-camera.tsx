import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, type MutableRefObject } from "react";
import { Vector3, type PerspectiveCamera } from "three";
import type { Vec2 } from "@/lib/town/shelves";
import { calm } from "./calm";
import type { Controls } from "./use-controls";

const TURN_SPEED = 1.8;
const LOOK_AT_HEIGHT = 1;
/** In front of the visitor, while a dialog changes the looks. */
const POSE = { distance: 5, height: 1.9 };
/** Half the width of that dialog in pixels. */
const DIALOG_HALF = 224;

/** Behind and above the visitor. */
export default function FollowCamera({
  controls,
  position,
  distance = 9,
  height = 6,
  posing,
  overview = false,
  sceneKey,
}: {
  controls: MutableRefObject<Controls>;
  position: MutableRefObject<Vec2>;
  distance?: number;
  height?: number;
  /** The visitor chooses a character: show the face beside the dialog. */
  posing: boolean;
  /** The whole room from above, while its owner changes it. */
  overview?: boolean;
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
    const tall = size.width < size.height;
    if (posing) {
      const { x, z } = position.current;
      const { heading } = controls.current;
      const far = POSE.distance * (tall ? 1.3 : 1);
      camera.position.set(
        x + Math.sin(heading) * far,
        POSE.height,
        z + Math.cos(heading) * far,
      );
      camera.lookAt(x, 0.75, z);
      // The dialog is at the bottom of a phone, and else in the middle.
      const seenHeight =
        2 *
        far *
        Math.tan((((camera as PerspectiveCamera).fov / 2) * Math.PI) / 180);
      if (tall) camera.translateY(-seenHeight * 0.33);
      else {
        const pixels = (DIALOG_HALF + size.width / 2) / 2;
        camera.translateX((-pixels / size.height) * seenHeight);
      }
      jump.current = true;
      return;
    }
    if (overview) {
      // The list of things is at the bottom: the room is above it.
      const far = tall ? 1.45 : 1;
      camera.position.set(0, 11.5 * far, 9.5 * far);
      camera.lookAt(0, 0, tall ? 3 : 1.6);
      jump.current = true;
      return;
    }
    const { current } = controls;
    const seconds = Math.min(delta, 0.1);
    current.yaw += current.turn() * TURN_SPEED * seconds;
    // A narrow screen shows less to the sides: step back.
    const back = tall ? 1.25 : 1;
    const { x, z } = position.current;
    const share = jump.current || calm() ? 1 : 1 - Math.exp(-6 * seconds);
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
