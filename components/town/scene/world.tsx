import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type MutableRefObject } from "react";
import { toast } from "sonner";
import {
  nearest,
  streetSpots,
  type Interaction,
} from "@/lib/town/interactions";
import { dailyCranes } from "@/lib/town/cranes";
import { EMPTY_LAYOUT, HOME, homeBoxes, homeSpots } from "@/lib/town/home";
import { TOWN } from "@/lib/town/map";
import { layoutRooms } from "@/lib/town/rooms";
import type { Vec2 } from "@/lib/town/shelves";
import { shownThings } from "@/lib/town/show";
import { roomSpots } from "@/lib/town/stock";
import type { TownData } from "../town-loader";
import { choose, dropAt, useEdit } from "../edit";
import { dayOf, spotsOf, useMe } from "../me";
import { useTown } from "../store";
import { useLate } from "../use-late";
import { useRoomStock } from "../use-room-stock";
import FollowCamera from "./follow-camera";
import HomeRoom from "./home-room";
import Lights from "./lights";
import Player from "./player";
import Sky from "./sky";
import Street from "./street";
import type { Controls } from "./use-controls";

const NOTHING: never[] = [];
/** The rooms are large, and the visitor starts on the street. */
const loadShopRoom = () => import("./shop-room").then((m) => m.default);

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
  asking,
  act,
}: TownData & {
  night: boolean;
  shadows: boolean;
  controls: MutableRefObject<Controls>;
  position: MutableRefObject<Vec2>;
  posing: boolean;
  /** The neighbour still needs help today. */
  asking: boolean;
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
        ? layoutRooms(shop.products, shop.facade)[scene.room]
        : undefined,
    [shop, scene],
  );
  const products = useMemo(
    () => room?.slots.map(({ product }) => product) ?? NOTHING,
    [room],
  );
  const live = useRoomStock(products);
  const ShopRoom = useLate(loadShopRoom, !!room, () => {
    toast("Chưa tải được tiệm. Bạn kiểm tra mạng rồi vào lại nhé.");
    act({ kind: "exit", room: 0 });
  });
  const banner = banners[0] ?? null;
  const home = scene.kind === "home";
  const day = useMe(dayOf);
  const found = useMe(spotsOf);
  const cranes = useMemo(
    () => dailyCranes(day).filter((spot) => !found.includes(spot)),
    [day, found],
  );
  const spots = useMemo(() => {
    if (home) return homeSpots(true);
    if (room) return roomSpots(room, live);
    return streetSpots(shops, newest, banner, cranes);
  }, [home, room, live, shops, newest, banner, cranes]);

  const me = useMe((state) => state.me);
  const draft = useEdit((state) => state.layout);
  const selected = useEdit((state) => state.selected);
  const covered = useEdit((state) => state.covered);
  const layout = draft ?? me?.layout ?? EMPTY_LAYOUT;
  const shown = useMemo(
    () => shownThings(me?.bought ?? [], layout.hidden),
    [me, layout.hidden],
  );
  const homeWorld = useMemo(
    () => ({ bounds: HOME.bounds, boxes: homeBoxes(layout) }),
    [layout],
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

  const goTo = (at: Vec2, then?: Interaction) =>
    controls.current.goTo(at, then);
  const place = shop && room ? `${shop.key}/${room.index}` : "street";
  const sceneKey = home ? "home" : place;
  const inside = home || !!room;
  return (
    <>
      <Lights
        night={night}
        indoors={inside}
        shadows={shadows}
        position={position}
      />
      {!inside && <Sky night={night} />}
      {home ? (
        <HomeRoom
          layout={layout}
          shown={shown}
          own
          editing={draft && { selected, onChoose: choose, onFloor: dropAt }}
          goTo={goTo}
        />
      ) : shop && room ? (
        ShopRoom && (
          <ShopRoom
            key={sceneKey}
            shop={shop}
            room={room}
            live={live}
            near={near}
            goTo={goTo}
          />
        )
      ) : (
        <Street
          shops={shops}
          newest={newest}
          banner={banner}
          night={night}
          near={near}
          cranes={cranes}
          asking={asking}
          position={position}
          goTo={goTo}
        />
      )}
      {!draft && (
        <Player
          world={home ? homeWorld : (room ?? TOWN)}
          controls={controls}
          position={position}
          onArrive={act}
        />
      )}
      <FollowCamera
        controls={controls}
        position={position}
        sceneKey={sceneKey}
        posing={posing}
        overview={draft && covered}
        distance={inside ? 8 : 9.6}
        height={inside ? 5.4 : 4.5}
      />
    </>
  );
}
