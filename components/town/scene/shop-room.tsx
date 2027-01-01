import { useEffect, useMemo } from "react";
import { CATEGORY_PAPER, TOWN_COLORS } from "@/lib/town/colors";
import type { Interaction } from "@/lib/town/interactions";
import { keeperPlace, type Counter, type Room } from "@/lib/town/rooms";
import type { Vec2 } from "@/lib/town/shelves";
import type { TownShop } from "@/lib/town/shops";
import { isSoldOut, type LiveStock } from "@/lib/town/stock";
import { productInteraction } from "@/lib/town/interactions";
import { PAPER_MATERIAL } from "../models/paper-model";
import { roomModel } from "../models/rooms";
import { signTexture } from "../models/sign";
import { useTown } from "../store";
import Ground from "./ground";
import Person from "./person";
import ProductShelf, { isClick } from "./product-shelf";
import { STEADY } from "./steady";

function Sign({ text, y, z }: { text: string; y: number; z: number }) {
  const texture = useMemo(
    () =>
      signTexture(
        text,
        { paper: TOWN_COLORS.ink, ink: TOWN_COLORS.white },
        3.4 / 0.6,
      ),
    [text],
  );
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh position={[0, y, z]}>
      <planeGeometry args={[3.4, 0.6]} />
      <meshBasicMaterial {...STEADY} map={texture} toneMapped={false} />
    </mesh>
  );
}

function Keeper({
  counter,
  onPick,
}: {
  counter: Counter;
  onPick(): void;
}) {
  // Never the same animal as the visitor.
  const bear = useTown((state) => state.look.character !== "bear");
  return (
    <Person
      at={keeperPlace(counter).at}
      rotationY={counter.rotationY}
      look={{ character: bear ? "bear" : "cat", outfit: "rose" }}
      onPick={onPick}
    />
  );
}

export default function ShopRoom({
  shop,
  room,
  live,
  near,
  goTo,
}: {
  shop: TownShop;
  room: Room;
  live: LiveStock;
  near: Interaction | null;
  goTo(at: Vec2, then?: Interaction): void;
}) {
  const model = useMemo(
    () => roomModel(room, CATEGORY_PAPER[shop.color]),
    [room, shop.color],
  );
  return (
    <>
      <Ground geometry={model.shell} goTo={goTo} />
      <mesh
        geometry={model.things}
        material={PAPER_MATERIAL}
        castShadow
        receiveShadow
        // A click on a shelf or a rug walks there.
        onClick={(event) => {
          if (!isClick(event)) return;
          event.stopPropagation();
          goTo({ x: event.point.x, z: event.point.z });
        }}
      />
      <Sign text={shop.name} y={3} z={-5.93} />
      {shop.products.length === 0 && (
        <Sign text="Sắp có hàng" y={1.35} z={-5.2} />
      )}
      <Keeper
        counter={room.counter}
        onPick={() => goTo(keeperPlace(room.counter).stand, { kind: "keeper" })}
      />
      <ProductShelf
        slots={room.slots}
        live={live}
        near={near?.kind === "product" ? near.slug : null}
        onPick={({ product, stand }) =>
          goTo(stand, productInteraction(product, isSoldOut(product, live)))
        }
      />
    </>
  );
}
