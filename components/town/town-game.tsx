"use client";

import { Canvas } from "@react-three/fiber";
import { useTheme } from "next-themes";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import { useCartStore } from "@/lib/client-store";
import { rememberTown } from "@/lib/town-visited";
import { TOWN } from "@/lib/town/map";
import type { Vec2 } from "@/lib/town/shelves";
import Quality from "./scene/quality";
import { useControls } from "./scene/use-controls";
import World from "./scene/world";
import { useTown } from "./store";
import type { TownData } from "./town-loader";
import CharacterPicker from "./ui/character-picker";
import { focusTown, TOWN_VIEW_ID } from "./ui/focus-town";
import Hud from "./ui/hud";
import Intro from "./ui/intro";
import Joystick from "./ui/joystick";
import ProductPanel from "./ui/product-panel";
import SearchPanel from "./ui/search-panel";
import TownDialog from "./ui/town-dialog";
import { useAct } from "./use-act";
import { useVisit } from "./use-visit";

const INTRO_KEY = "town-intro";
/** Radians for each pixel of a drag. */
const DRAG_TURN = 0.006;

function introSeen(): boolean {
  try {
    return localStorage.getItem(INTRO_KEY) === "1";
  } catch {
    return false;
  }
}

export default function TownGame({
  onLost,
  ...data
}: TownData & {
  /** The browser took the WebGL context away. */
  onLost(): void;
}) {
  const { shops } = data;
  const night = useTheme().resolvedTheme === "dark";
  const panel = useTown((state) => state.panel);
  const open = useTown((state) => state.open);
  const cartOpen = useCartStore((state) => state.cartOpen);
  const [intro, setIntro] = useState(() => !introSeen());
  const controls = useControls(!panel && !cartOpen && !intro);
  const position = useRef<Vec2>(useTown.getState().at);
  const act = useAct(shops);
  useVisit();

  useEffect(() => {
    rememberTown();
    // Back from another page: the panel is old, and the shop can be gone.
    const { scene, go, open: show } = useTown.getState();
    show(null);
    if (
      scene.kind === "shop" &&
      !shops.some(({ key }) => key === scene.shopKey)
    ) {
      go({ kind: "street" }, TOWN.spawn);
    }
  }, [shops]);

  // The cart gives the focus back to the header, which is inert here.
  const hadCart = useRef(false);
  useEffect(() => {
    if (hadCart.current && !cartOpen) setTimeout(focusTown, 0);
    hadCart.current = cartOpen;
  }, [cartOpen]);

  const [slow, setSlow] = useState(false);
  // A phone has small pixels: more of them only cost time.
  const [finest] = useState(() =>
    window.matchMedia("(pointer: coarse)").matches ? 1.5 : 2,
  );

  const drag = useRef<{ id: number; x: number } | null>(null);
  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerId !== drag.current?.id) return;
    controls.current.yaw -= (event.clientX - drag.current.x) * DRAG_TURN;
    drag.current.x = event.clientX;
  };
  const endDrag = (event: PointerEvent) => {
    if (event.pointerId === drag.current?.id) drag.current = null;
  };

  const closeIntro = useCallback(() => {
    setIntro(false);
    try {
      localStorage.setItem(INTRO_KEY, "1");
    } catch {
      // Blocked storage: the steps show again next time.
    }
  }, []);

  const product = useMemo(() => {
    if (panel?.kind !== "product") return undefined;
    return shops
      .flatMap((shop) => shop.products)
      .find(({ slug }) => slug === panel.slug);
  }, [panel, shops]);

  return (
    <>
      <div
        id={TOWN_VIEW_ID}
        tabIndex={0}
        // The keys belong to the visitor here, not to a screen reader.
        role="application"
        aria-label="Phố 3D. Phím mũi tên để đi, Q và R để xoay, E để chọn."
        className="h-full w-full touch-none select-none outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-ring"
        onPointerDown={(event) => {
          if (!drag.current) {
            drag.current = { id: event.pointerId, x: event.clientX };
          }
        }}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={endDrag}
      >
        <Canvas
          // The paper keeps its own colors, as in the mockup.
          flat
          shadows="soft"
          dpr={slow ? 1 : [1, finest]}
          camera={{ fov: 40, near: 0.5, far: 90 }}
          onCreated={({ gl, scene, camera }) => {
            const { domElement } = gl;
            domElement.addEventListener("webglcontextlost", () => {
              // React Three Fiber also ends the context of a view that is gone.
              if (domElement.isConnected) onLost();
            });
            if (process.env.NODE_ENV !== "production") {
              (window as any).__town = { gl, scene, camera, position, controls };
            }
          }}
        >
          <Quality onSlow={() => setSlow(true)} />
          <World
            {...data}
            night={night}
            shadows={!slow}
            controls={controls}
            position={position}
            posing={intro || panel?.kind === "character"}
            act={act}
          />
        </Canvas>
      </div>
      <Hud
        shops={shops}
        act={act}
        joystick={
          <Joystick
            onMove={(value) => {
              controls.current.stick = value;
              if (value.x || value.z) controls.current.target = null;
            }}
          />
        }
      />
      {intro && <Intro onClose={closeIntro} />}
      {product && <ProductPanel key={product.id} product={product} />}
      {panel?.kind === "search" && <SearchPanel shops={shops} />}
      {panel?.kind === "character" && (
        <TownDialog
          title="Đổi nhân vật"
          description="Trình duyệt nhớ lựa chọn của bạn."
          onClose={() => open(null)}
        >
          <CharacterPicker />
        </TownDialog>
      )}
    </>
  );
}
