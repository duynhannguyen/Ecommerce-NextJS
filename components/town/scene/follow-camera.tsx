import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, type MutableRefObject } from "react";
import { Vector3, type PerspectiveCamera } from "three";
import type { Vec2 } from "@/lib/town/shelves";
import { calm } from "./calm";
import type { Controls } from "./use-controls";

const TURN_SPEED = 1.8;
const LOOK_AT_HEIGHT = 1.35;
/** How large the study room is on the screen, and its half depth. */
const ROOM_WIDE = 8.6;
const ROOM_HIGH = 8.4;
const ROOM_DEPTH = 2.4;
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
  overview = null,
  sceneKey,
}: {
  controls: MutableRefObject<Controls>;
  position: MutableRefObject<Vec2>;
  distance?: number;
  height?: number;
  /** The visitor chooses a character: show the face beside the dialog. */
  posing: boolean;
  /**
   * The whole room from above, while its owner changes it: the height of the
   * list at the bottom, in pixels.
   */
  overview?: number | null;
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
    if (overview !== null) {
      // The whole room in the part of the window that the list leaves free.
      const { fov } = camera as PerspectiveCamera;
      const share = 2 * Math.tan(((fov / 2) * Math.PI) / 180);
      const free = Math.max(0.3, 1 - overview / size.height);
      const far =
        ROOM_DEPTH +
        Math.max(
          ROOM_WIDE / (share * (size.width / size.height)),
          ROOM_HIGH / (share * free),
        );
      camera.position.set(0, far * 0.78 + 1, far * 0.63);
      camera.lookAt(0, 1, 0);
      camera.translateY((-(1 - free) / 2) * share * far);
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
