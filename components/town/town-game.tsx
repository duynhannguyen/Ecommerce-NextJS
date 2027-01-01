"use client";

import { Canvas } from "@react-three/fiber";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCartStore } from "@/lib/client-store";
import { rememberTown } from "@/lib/town-visited";
import { HOME } from "@/lib/town/home";
import { TOWN } from "@/lib/town/map";
import type { Vec2 } from "@/lib/town/shelves";
import Quality from "./scene/quality";
import { useControls } from "./scene/use-controls";
import { useDragTurn } from "./scene/use-drag-turn";
import { VIEW } from "./scene/view";
import World from "./scene/world";
import { stopEdit } from "./edit";
import { checkDay, enter, hasHome, useMe } from "./me";
import { holdPictures, questPicture } from "./pictures";
import { useTown } from "./store";
import type { TownData } from "./town-loader";
import BoughtPanel from "./ui/bought-panel";
import CharacterPicker from "./ui/character-picker";
import Decorate from "./ui/decorate";
import DecorationShop from "./ui/decoration-shop";
import { focusTown, TOWN_VIEW_ID } from "./ui/focus-town";
import Hud from "./ui/hud";
import Intro from "./ui/intro";
import Joystick from "./ui/joystick";
import ProductPanel from "./ui/product-panel";
import QuestPanel from "./ui/quest-panel";
import RewardPanel from "./ui/reward-panel";
import SearchPanel from "./ui/search-panel";
import SharePanel from "./ui/share-panel";
import SignInPanel from "./ui/sign-in";
import TodayPanel from "./ui/today-panel";
import TownDialog from "./ui/town-dialog";
import { useAct } from "./use-act";
import { useNearPicture } from "./use-near-picture";
import { useQuest } from "./use-quest";
import { useVisit } from "./use-visit";

const INTRO_KEY = "town-intro";

function introSeen(): boolean {
  try {
    return localStorage.getItem(INTRO_KEY) === "1";
  } catch {
    return false;
  }
}

/** The first visit of this tab chooses where it starts. Later ones go on. */
let started = false;

/** "Góc học tập" of the account menu leads to the study room. */
function wantsHome(): boolean {
  const url = new URL(window.location.href);
  if (url.searchParams.get("to") !== "home") return false;
  url.searchParams.delete("to");
  // The same state object: Next.js keeps its own data there.
  window.history.replaceState(window.history.state, "", url);
  return true;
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
  const quest = useQuest(shops);
  useVisit();
  useNearPicture(shops);
  const wantedItem = (!quest.done && quest.item) || undefined;
  useEffect(() => holdPictures(questPicture(wantedItem)), [wantedItem]);

  useEffect(() => {
    rememberTown();
    // Back from another page: the panel is old, and the shop can be gone.
    const { scene, go, open: show } = useTown.getState();
    show(null);
    stopEdit();
    if (
      scene.kind === "shop" &&
      !shops.some(({ key }) => key === scene.shopKey)
    ) {
      go({ kind: "street" }, TOWN.spawn);
    }
  }, [shops]);

  useEffect(() => {
    const { go } = useTown.getState();
    const asked = wantsHome();
    const again = !started && hasHome();
    started = true;
    if (asked || again) go({ kind: "home" }, HOME.entry);
    void enter().then(() => {
      // Signed out since the last visit: the town is the better start.
      if (again && !asked && useMe.getState().me === null) {
        const { scene } = useTown.getState();
        if (scene.kind === "home") go({ kind: "street" }, TOWN.spawn);
      }
    });
    const timer = setInterval(checkDay, 60_000);
    return () => clearInterval(timer);
  }, []);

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

  const drag = useDragTurn(controls);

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
        {...drag}
      >
        <Canvas
          {...VIEW}
          dpr={slow ? 1 : [1, finest]}
          onCreated={({ gl, scene, camera }) => {
            const { domElement } = gl;
            domElement.addEventListener("webglcontextlost", () => {
              // React Three Fiber also ends the context of a view that is gone.
              if (domElement.isConnected) onLost();
            });
            if (process.env.NODE_ENV !== "production") {
              (window as any).__town = {
                gl,
                scene,
                camera,
                position,
                controls,
              };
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
            asking={!!quest.item && !quest.done}
            act={act}
          />
        </Canvas>
      </div>
      {panel?.kind === "decorate" ? (
        <Decorate />
      ) : (
        <Hud
          shops={shops}
          act={act}
          quest={quest}
          joystick={
            <Joystick
              onMove={(value) => {
                controls.current.stick = value;
                if (value.x || value.z) controls.current.target = null;
              }}
            />
          }
        />
      )}
      {intro && <Intro onClose={closeIntro} />}
      {product && (
        <ProductPanel
          key={product.id}
          product={product}
          wanted={
            quest.accepted && !quest.done && quest.item?.id === product.id
          }
        />
      )}
      {panel?.kind === "today" && <TodayPanel quest={quest} />}
      {panel?.kind === "quest" && <QuestPanel quest={quest} />}
      {panel?.kind === "sign-in" && <SignInPanel />}
      {panel?.kind === "decorations" && <DecorationShop />}
      {panel?.kind === "bought" && <BoughtPanel />}
      {panel?.kind === "share" && <SharePanel />}
      {panel?.kind === "rewards" && <RewardPanel />}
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
