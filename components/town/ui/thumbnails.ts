import { useEffect, useState } from "react";
import {
  AmbientLight,
  Box3,
  DirectionalLight,
  Mesh,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";
import { DECORATIONS } from "@/lib/town/decorations";
import { DECORATION_MODELS } from "../models/decorations";
import { PAPER_MATERIAL } from "../models/paper-model";

const SIZE = 144;
let pictures: Record<string, string> | undefined;

/** Draws every thing once, with a view of its own that is gone after that. */
function draw(): Record<string, string> {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true });
  try {
    renderer.setSize(SIZE, SIZE, false);
    const camera = new PerspectiveCamera(30, 1, 0.1, 50);
    const sun = new DirectionalLight("white", 2.2);
    sun.position.set(2, 4, 5);
    const made: Record<string, string> = {};
    for (const { id, kind } of DECORATIONS) {
      const geometry = DECORATION_MODELS[id]?.();
      if (!geometry) continue;
      const scene = new Scene();
      scene.add(
        new AmbientLight("white", 1.7),
        sun,
        new Mesh(geometry, PAPER_MATERIAL),
      );
      const box = new Box3().setFromBufferAttribute(
        geometry.getAttribute("position") as any,
      );
      const middle = box.getCenter(new Vector3());
      const far = box.getSize(new Vector3()).length() * 1.75;
      const from =
        kind === "wall"
          ? [0.25, 0.1, 1]
          : kind === "rug"
            ? [0, 1, 0.7]
            : [0.5, 0.45, 1];
      camera.position.set(from[0], from[1], from[2]).setLength(far).add(middle);
      camera.lookAt(middle);
      renderer.render(scene, camera);
      made[id] = renderer.domElement.toDataURL();
    }
    return made;
  } finally {
    renderer.dispose();
    renderer.forceContextLoss();
  }
}

/** Pictures of the decorations, by id. Without them the names are enough. */
export function useThumbnails(): Record<string, string> {
  const [ready, setReady] = useState(pictures ?? {});
  useEffect(() => {
    // Many cards ask at once: the first one draws for all.
    try {
      pictures ??= draw();
    } catch {
      // No second WebGL view: the cards show their names.
      pictures = {};
    }
    setReady(pictures);
  }, []);
  return ready;
}
