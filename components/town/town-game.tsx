"use client";

import { Canvas } from "@react-three/fiber";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { TownData } from "./town-loader";

export default function TownGame({
  onLost,
}: TownData & {
  /** The browser took the WebGL context away. */
  onLost(): void;
}) {
  return (
    <>
      <Canvas
        camera={{ position: [0, 8, 12], fov: 45 }}
        onCreated={({ gl }) =>
          gl.domElement.addEventListener("webglcontextlost", onLost)
        }
      >
        <ambientLight intensity={2} />
        <mesh rotation-x={-Math.PI / 2}>
          <planeGeometry args={[34, 39]} />
          <meshLambertMaterial color="#bdeed4" />
        </mesh>
      </Canvas>
      <Button asChild variant="secondary" className="absolute left-4 top-4">
        <Link href="/">Về shop thường</Link>
      </Button>
    </>
  );
}
