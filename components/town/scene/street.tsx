import { useEffect, useMemo, type MutableRefObject } from "react";
import type { BannerView } from "@/lib/banner";
import type { Look } from "@/lib/town/character";
import { CATEGORY_PAPER, TOWN_COLORS } from "@/lib/town/colors";
import type { Interaction } from "@/lib/town/interactions";
import { TOWN } from "@/lib/town/map";
import { placeOn, type Slot, type Vec2 } from "@/lib/town/shelves";
import type { TownShop } from "@/lib/town/shops";
import type { LiveStock } from "@/lib/town/stock";
import type { ProductCard } from "@/server/catalog/types";
import { buildFacade, buildHouse } from "../models/facades";
import { PAPER_MATERIAL } from "../models/paper-model";
import {
  emptyPlots,
  ground,
  scenery,
  streetLights,
} from "../models/places";
import { signTexture } from "../models/sign";
import Building, { GLOW } from "./building";
import Cranes from "./cranes";
import Ground from "./ground";
import Halos from "./halos";
import Person from "./person";
import ProductShelf, { isClick } from "./product-shelf";
import { STEADY } from "./steady";
import { usePicture } from "./use-picture";

type GoTo = (at: Vec2, then?: Interaction) => void;
const NO_NEWS: LiveStock = {};
const NEIGHBOUR: Look = { character: "rabbit", outfit: "leaf" };

/** What the big box of the home page shows, on a board of the square. */
function Banner({
  banner,
  onPick,
}: {
  banner: BannerView | null;
  onPick(): void;
}) {
  const { texture } = usePicture(banner?.imageUrl);
  const title = banner ? banner.title || banner.alt : "Phố Gấp Trang";
  const image = texture?.image as { width: number; height: number } | undefined;
  const ratio = image ? image.width / image.height : 1;
  // Only the picture of an "image" banner is made for the whole board.
  const whole = banner?.kind === "image" && !!texture;
  const height = whole ? Math.min(1.5, 2.8 / ratio) : title ? 0.95 : 1.5;
  const text = useMemo(
    () =>
      title
        ? signTexture(
            title,
            { paper: TOWN_COLORS.blue, ink: TOWN_COLORS.white },
            2.8 / 0.5,
          )
        : null,
    [title],
  );
  useEffect(() => () => text?.dispose(), [text]);
  const { x, z } = TOWN.bannerBoard.center;

  return (
    <group
      position={[x, 1.75, z + 0.07]}
      onClick={(event) => {
        if (!isClick(event) || !banner) return;
        event.stopPropagation();
        onPick();
      }}
    >
      <mesh>
        <planeGeometry args={[2.8, 1.5]} />
        <meshBasicMaterial color={TOWN_COLORS.blue} />
      </mesh>
      {texture && (
        <mesh position={[0, whole || !title ? 0 : 0.25, 0.01]}>
          <planeGeometry args={[Math.min(2.8, height * ratio), height]} />
          <meshBasicMaterial {...STEADY} map={texture} toneMapped={false} />
        </mesh>
      )}
      {text && !whole && (
        <mesh position={[0, texture ? -0.5 : 0, 0.012]}>
          <planeGeometry args={[2.8, 0.5]} />
          <meshBasicMaterial {...STEADY} map={text} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}

export default function Street({
  shops,
  newest,
  banner,
  night,
  near,
  cranes,
  asking,
  position,
  goTo,
}: {
  shops: TownShop[];
  newest: ProductCard[];
  banner: BannerView | null;
  night: boolean;
  near: Interaction | null;
  /** The cranes that are still there. */
  cranes: number[];
  /** The neighbour still needs help today. */
  asking: boolean;
  position: MutableRefObject<Vec2>;
  goTo: GoTo;
}) {
  const { floor, still, lights } = useMemo(() => {
    const empty = emptyPlots(shops.map(({ plot }) => plot));
    return {
      floor: ground(empty),
      still: scenery(empty),
      lights: streetLights(empty),
    };
  }, [shops]);
  useEffect(
    () => () => {
      [floor, still, lights.geometry].forEach((made) => made.dispose());
    },
    [floor, still, lights],
  );
  const slots = useMemo(
    () =>
      newest
        .slice(0, TOWN.newShelf.stands.length)
        .map((product, index): Slot => ({
          product,
          ...placeOn(TOWN.newShelf.shelf, index),
        })),
    [newest],
  );

  return (
    <>
      <Ground geometry={floor} goTo={goTo} />
      <mesh
        geometry={still}
        material={PAPER_MATERIAL}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={lights.geometry}
        material={night ? GLOW : PAPER_MATERIAL}
      />
      {night && <Halos at={lights.at} />}
      {shops.map((shop) => {
        const plot = TOWN.plots[shop.plot];
        return (
          <Building
            key={shop.key}
            plot={plot}
            model={buildFacade(shop.facade, CATEGORY_PAPER[shop.color])}
            sign={shop.name}
            night={night}
            position={position}
            onPick={() =>
              goTo(plot.door, {
                kind: "shop",
                shopKey: shop.key,
                name: shop.name,
              })
            }
          />
        );
      })}
      <Building
        plot={TOWN.house}
        model={buildHouse()}
        sign="Nhà của bạn"
        night={night}
        position={position}
        onPick={() => goTo(TOWN.house.door, { kind: "house" })}
      />
      <Banner banner={banner} onPick={() => goTo(TOWN.bannerBoard.stand)} />
      <NewSign />
      <Cranes spots={cranes} night={night} goTo={goTo} />
      <Person
        at={TOWN.neighbour.center}
        rotationY={TOWN.neighbour.rotationY}
        look={NEIGHBOUR}
        mark={asking ? "!" : null}
        onPick={() => goTo(TOWN.neighbour.stand, { kind: "neighbour" })}
      />
      <ProductShelf
        slots={slots}
        live={NO_NEWS}
        near={near?.kind === "product" ? near.slug : null}
        onPick={({ product, stand }) =>
          goTo(stand, {
            kind: "product",
            slug: product.slug,
            title: product.title,
            price: product.price,
            soldOut: false,
          })
        }
      />
    </>
  );
}

function NewSign() {
  const texture = useMemo(
    () =>
      signTexture(
        "Mới lên kệ",
        { paper: TOWN_COLORS.sun, ink: TOWN_COLORS.ink },
        2.2 / 0.42,
      ),
    [],
  );
  useEffect(() => () => texture.dispose(), [texture]);
  const { x, z } = TOWN.newShelf.shelf.center;
  return (
    <mesh position={[x, 2.95, z + 0.1]}>
      <planeGeometry args={[2.2, 0.42]} />
      <meshBasicMaterial {...STEADY} map={texture} toneMapped={false} />
    </mesh>
  );
}
