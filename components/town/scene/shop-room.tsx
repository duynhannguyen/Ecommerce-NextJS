import { useEffect, useMemo } from "react";
import { CATEGORY_PAPER, TOWN_COLORS } from "@/lib/town/colors";
import type { Interaction } from "@/lib/town/interactions";
import type { Room, Vec2 } from "@/lib/town/shelves";
import type { TownShop } from "@/lib/town/shops";
import { isSoldOut, type LiveStock } from "@/lib/town/stock";
import { productInteraction } from "@/lib/town/interactions";
import { roomModel } from "../models/places";
import { signTexture } from "../models/sign";
import { useTown } from "../store";
import Ground from "./ground";
import Person from "./person";
import ProductShelf from "./product-shelf";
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

function Keeper({ at, onPick }: { at: Vec2; onPick(): void }) {
  // Never the same animal as the visitor.
  const bear = useTown((state) => state.look.character !== "bear");
  return (
    <Person
      at={{ x: at.x, z: at.z + 0.75 }}
      rotationY={Math.PI}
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
  useEffect(() => () => model.dispose(), [model]);
  const { keeper } = room;
  return (
    <>
      <Ground geometry={model} goTo={goTo} />
      <Sign text={shop.name} y={3} z={-5.93} />
      {shop.products.length === 0 && (
        <Sign text="Sắp có hàng" y={1.35} z={-5.2} />
      )}
      <Keeper
        at={keeper}
        onPick={() =>
          goTo({ x: keeper.x, z: keeper.z - 1 }, { kind: "keeper" })
        }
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
