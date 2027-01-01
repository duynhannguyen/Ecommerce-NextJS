import { useEffect, useMemo } from "react";
import { BoxGeometry, MeshBasicMaterial } from "three";
import { TOWN_COLORS } from "@/lib/town/colors";
import { decoration } from "@/lib/town/decorations";
import {
  BOOKSHELF,
  DESK,
  floorPlace,
  HOME,
  WALL_PLACES,
  type Layout,
} from "@/lib/town/home";
import type { Interaction } from "@/lib/town/interactions";
import type { Vec2 } from "@/lib/town/shelves";
import type { ShownThing, ShownThings } from "@/lib/town/show";
import { DECORATION_MODELS, WALL_PAPER } from "../models/decorations";
import {
  DESK_SCALE,
  deskPlace,
  homeFloor,
  homeWalls,
  SHELF_SCALE,
  shelfPlace,
} from "../models/home";
import { PAPER_MATERIAL } from "../models/paper-model";
import { productModel } from "../models/products";
import Cover from "./cover";
import Ground from "./ground";
import { isClick } from "./product-shelf";

const BOX = new BoxGeometry(1, 1, 1);
const CHOSEN = new MeshBasicMaterial({ color: TOWN_COLORS.sun });
/** The middle of a picture on the wall. */
const PICTURE_Y = 2.15;

function Bought({
  thing,
  at,
  scale,
}: {
  thing: ShownThing;
  at: [number, number, number];
  scale: number;
}) {
  return (
    <group position={at} scale={scale}>
      <mesh
        geometry={productModel(thing.look)}
        material={PAPER_MATERIAL}
        castShadow
        receiveShadow
        raycast={() => null}
      />
      {thing.look.kind === "book" && (
        <Cover
          url={thing.image ?? undefined}
          title={thing.title}
          paper={TOWN_COLORS.butter}
        />
      )}
    </group>
  );
}

/** While the owner changes the room. */
export type Editing = {
  selected: string | null;
  onChoose(id: string): void;
  onFloor(at: Vec2): void;
};

export default function HomeRoom({
  layout,
  shown,
  editing,
  own,
  goTo,
}: {
  layout: Layout;
  shown: ShownThings;
  editing: Editing | null;
  /** The visitor lives here. Else it is a shared room. */
  own: boolean;
  goTo(at: Vec2, then?: Interaction): void;
}) {
  const walls = useMemo(
    () => homeWalls(WALL_PAPER[layout.paint ?? ""] ?? TOWN_COLORS.butter),
    [layout.paint],
  );
  useEffect(() => () => walls.dispose(), [walls]);
  const pick = (id: string) => (event: any) => {
    if (!editing || !isClick(event)) return;
    event.stopPropagation();
    editing.onChoose(id);
  };

  return (
    <>
      <Ground geometry={homeFloor()} goTo={editing ? editing.onFloor : goTo} />
      <mesh geometry={walls} material={PAPER_MATERIAL} receiveShadow />
      {shown.books.map((thing, i) => (
        <Bought key={i} thing={thing} at={shelfPlace(i)} scale={SHELF_SCALE} />
      ))}
      {shown.things.map((thing, i) => (
        <Bought key={i} thing={thing} at={deskPlace(i)} scale={DESK_SCALE} />
      ))}
      {layout.floor.map((thing) => {
        const { at, size } = floorPlace(thing);
        const flat = decoration(thing.id)?.kind === "rug";
        return (
          <group key={thing.id} position={[at.x, 0, at.z]}>
            {editing?.selected === thing.id && (
              <mesh
                geometry={BOX}
                material={CHOSEN}
                // Over a rug that lies there, and around a rug itself.
                position={[0, flat ? 0.004 : 0.045, 0]}
                scale={[
                  size[0] + (flat ? 0.2 : 0),
                  0.012,
                  size[1] + (flat ? 0.2 : 0),
                ]}
              />
            )}
            <mesh
              geometry={DECORATION_MODELS[thing.id]()}
              material={PAPER_MATERIAL}
              rotation-y={(-thing.turn * Math.PI) / 2}
              castShadow={!flat}
              receiveShadow
              onClick={editing && !flat ? pick(thing.id) : undefined}
            />
          </group>
        );
      })}
      {layout.wall.map(({ id, slot }) => {
        const { at, rotationY } = WALL_PLACES[slot];
        return (
          <group
            key={id}
            position={[at.x, PICTURE_Y, at.z]}
            rotation-y={rotationY}
          >
            {editing?.selected === id && (
              <mesh
                geometry={BOX}
                material={CHOSEN}
                position={[0, 0, 0.012]}
                scale={[1.25, 1.05, 0.012]}
              />
            )}
            <mesh
              geometry={DECORATION_MODELS[id]()}
              material={PAPER_MATERIAL}
              position={[0, 0, 0.02]}
              onClick={pick(id)}
            />
          </group>
        );
      })}
      {/* The bookshelf and the desk are a part of the floor: a click on them
          walks to them. */}
      {own && !editing && <Uses goTo={goTo} />}
    </>
  );
}

function Uses({ goTo }: { goTo(at: Vec2, then?: Interaction): void }) {
  return (
    <>
      {(
        [
          [DESK, [2, 1.2, 0.9], HOME.deskStand, { kind: "decorate" }],
          [BOOKSHELF, [3, 2.3, 0.6], HOME.shelfStand, { kind: "bought" }],
        ] as const
      ).map(([{ x, z }, size, stand, then]) => (
        <mesh
          key={then.kind}
          position={[x, size[1] / 2, z]}
          visible={false}
          onClick={(event) => {
            if (!isClick(event)) return;
            event.stopPropagation();
            goTo(stand, then);
          }}
        >
          <boxGeometry args={[size[0], size[1], size[2]]} />
        </mesh>
      ))}
    </>
  );
}
