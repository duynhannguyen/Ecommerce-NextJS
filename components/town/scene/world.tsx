import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type MutableRefObject } from "react";
import {
  nearest,
  streetSpots,
  type Interaction,
} from "@/lib/town/interactions";
import { TOWN } from "@/lib/town/map";
import { layoutRooms, type Vec2 } from "@/lib/town/shelves";
import { roomSpots } from "@/lib/town/stock";
import type { TownData } from "../town-loader";
import { useTown } from "../store";
import { useRoomStock } from "../use-room-stock";
import FollowCamera from "./follow-camera";
import Lights from "./lights";
import Player from "./player";
import ShopRoom from "./shop-room";
import Street from "./street";
import type { Controls } from "./use-controls";

const NOTHING: never[] = [];

/** The scene that the visitor is in, and what is in reach there. */
export default function World({
  shops,
  newest,
  banners,
  night,
  shadows,
  controls,
  position,
  posing,
  act,
}: TownData & {
  night: boolean;
  shadows: boolean;
  controls: MutableRefObject<Controls>;
  position: MutableRefObject<Vec2>;
  posing: boolean;
  act(interaction: Interaction): void;
}) {
  const scene = useTown((state) => state.scene);
  const near = useTown((state) => state.near);
  const setNear = useTown((state) => state.setNear);

  const shop =
    scene.kind === "shop"
      ? shops.find(({ key }) => key === scene.shopKey)
      : undefined;
  const room = useMemo(
    () =>
      shop && scene.kind === "shop"
        ? layoutRooms(shop.products)[scene.room]
        : undefined,
    [shop, scene],
  );
  const products = useMemo(
    () => room?.slots.map(({ product }) => product) ?? NOTHING,
    [room],
  );
  const live = useRoomStock(products);
  const banner = banners[0] ?? null;
  const spots = useMemo(
    () => (room ? roomSpots(room, live) : streetSpots(shops, newest, banner)),
    [room, live, shops, newest, banner],
  );

  const pressed = useRef(controls.current.interact);
  useFrame(() => {
    // The spots keep their interactions, so the same one is the same object.
    const found = nearest(position.current, spots);
    if (found !== useTown.getState().near) setNear(found);
    if (pressed.current !== controls.current.interact) {
      pressed.current = controls.current.interact;
      if (found) act(found);
    }
  });

  const goTo = (at: Vec2, then?: Interaction) => controls.current.goTo(at, then);
  const sceneKey = shop && room ? `${shop.key}/${room.index}` : "street";
  return (
    <>
      <Lights
        night={night}
        indoors={!!room}
        shadows={shadows}
        position={position}
      />
      {shop && room ? (
        <ShopRoom
          key={sceneKey}
          shop={shop}
          room={room}
          live={live}
          near={near}
          goTo={goTo}
        />
      ) : (
        <Street
          shops={shops}
          newest={newest}
          banner={banner}
          night={night}
          near={near}
          position={position}
          goTo={goTo}
        />
      )}
      <Player
        world={room ?? TOWN}
        controls={controls}
        position={position}
        onArrive={act}
      />
      <FollowCamera
        controls={controls}
        position={position}
        sceneKey={sceneKey}
        posing={posing}
        distance={room ? 8 : 11}
        height={room ? 6 : 6.6}
      />
    </>
  );
}
