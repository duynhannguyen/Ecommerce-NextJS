"use client";

import { Canvas } from "@react-three/fiber";
import { useTheme } from "next-themes";
import Link from "next/link";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import ThemeToggle from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import { HOME, homeBoxes } from "@/lib/town/home";
import { TOWN } from "@/lib/town/map";
import type { Vec2 } from "@/lib/town/shelves";
import type { SharedRoom } from "@/server/town/share";
import { roomTitle } from "./room-loader";
import FollowCamera from "./scene/follow-camera";
import HomeRoom from "./scene/home-room";
import Lights from "./scene/lights";
import Player from "./scene/player";
import Quality from "./scene/quality";
import { useControls } from "./scene/use-controls";
import { useDragTurn } from "./scene/use-drag-turn";
import { useTown } from "./store";
import { TOWN_VIEW_ID } from "./ui/focus-town";
import Joystick from "./ui/joystick";

/** A walk through the room of somebody else. There is nothing to change. */
export default function RoomGame({
  room,
  onLost,
}: {
  room: SharedRoom;
  onLost(): void;
}) {
  const night = useTheme().resolvedTheme === "dark";
  const controls = useControls(true);
  const drag = useDragTurn(controls);
  const [slow, setSlow] = useState(false);
  const layout = useMemo(() => ({ ...room.layout, hidden: [] }), [room.layout]);
  const world = useMemo(
    () => ({ bounds: HOME.bounds, boxes: homeBoxes(layout) }),
    [layout],
  );
  const position = useRef<Vec2>(HOME.entry);
  // The town keeps its place in the same store: it starts on the square then.
  useLayoutEffect(() => {
    const { go } = useTown.getState();
    go({ kind: "home" }, HOME.entry);
    return () => go({ kind: "street" }, TOWN.spawn);
  }, []);

  return (
    <>
      <h1 className="sr-only">{roomTitle(room)}</h1>
      <div
        id={TOWN_VIEW_ID}
        tabIndex={0}
        role="application"
        aria-label="Phòng 3D. Phím mũi tên để đi, Q và R để xoay."
        className="h-full w-full touch-none select-none outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-ring"
        {...drag}
      >
        <Canvas
          flat
          shadows="soft"
          dpr={slow ? 1 : [1, 1.5]}
          camera={{ fov: 40, near: 0.5, far: 90 }}
          onCreated={({ gl: { domElement } }) =>
            domElement.addEventListener("webglcontextlost", () => {
              if (domElement.isConnected) onLost();
            })
          }
        >
          <Quality onSlow={() => setSlow(true)} />
          <Lights night={night} indoors shadows={!slow} position={position} />
          <HomeRoom
            layout={layout}
            shown={room.shown}
            editing={null}
            own={false}
            goTo={(at) => controls.current.goTo(at)}
          />
          <Player
            world={world}
            controls={controls}
            position={position}
            onArrive={() => {}}
          />
          <FollowCamera
            controls={controls}
            position={position}
            posing={false}
            sceneKey="room"
            distance={8}
            height={6}
          />
        </Canvas>
      </div>
      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 sm:p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <p className="min-w-0 max-w-full break-words rounded-tile border bg-card/95 px-4 py-2 font-display font-bold text-card-foreground shadow-sm">
            {roomTitle(room)}
          </p>
          <div className="pointer-events-auto ml-auto flex items-center gap-1 rounded-full border bg-card/95 p-1 text-card-foreground shadow-sm">
            <ThemeToggle />
            <Button asChild>
              <Link href="/town">Dạo phố</Link>
            </Button>
          </div>
        </div>
        <div className="pointer-events-auto hidden w-fit [@media(pointer:coarse)]:block">
          <Joystick
            onMove={(value) => {
              controls.current.stick = value;
              if (value.x || value.z) controls.current.target = null;
            }}
          />
        </div>
      </div>
    </>
  );
}
