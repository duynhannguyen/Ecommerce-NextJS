import { useEffect, useMemo } from "react";
import { BoxGeometry, MeshBasicMaterial, MeshLambertMaterial } from "three";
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
  BOARDS,
  BOOKS_ON_BOARD,
  DESK_TOP,
  homeFloor,
  homeWalls,
} from "../models/home";
import { PAPER_MATERIAL } from "../models/paper-model";
import Ground from "./ground";
import Picture, { type Body } from "./picture";
import { isClick } from "./product-shelf";

const BOX = new BoxGeometry(1, 1, 1);
const PAPER = new MeshLambertMaterial({ color: TOWN_COLORS.paper });
const CHOSEN = new MeshBasicMaterial({ color: TOWN_COLORS.sun });
/** The middle of a picture on the wall. */
const PICTURE_Y = 2.15;

const BODY: Record<ShownThing["kind"], Body> = {
  book: { width: 0.33, height: 0.5, depth: 0.08, cover: true },
  notebook: { width: 0.34, height: 0.45, depth: 0.05, cover: true },
  thing: { width: 0.27, height: 0.27, depth: 0.03, cover: false },
};

function Bought({
  thing,
  at,
}: {
  thing: ShownThing;
  at: [number, number, number];
}) {
  const body = BODY[thing.kind];
  return (
    // It leans back a little, so that the camera sees the front.
    <group position={at} rotation-x={-0.12}>
      <mesh
        geometry={BOX}
        material={PAPER}
        position={[0, body.height / 2, 0]}
        scale={[body.width, body.height, body.depth]}
        raycast={() => null}
      />
      <Picture
        url={thing.image ?? undefined}
        title={thing.title}
        paper={TOWN_COLORS.butter}
        body={body}
      />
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
        <Bought
          key={i}
          thing={thing}
          at={[
            BOOKSHELF.x - 1.23 + (i % BOOKS_ON_BOARD) * 0.352,
            BOARDS[Math.floor(i / BOOKS_ON_BOARD)],
            BOOKSHELF.z + 0.08,
          ]}
        />
      ))}
      {shown.things.map((thing, i) => (
        <Bought
          key={i}
          thing={thing}
          at={[
            DESK.x - 0.5 + (i % 3) * 0.42,
            DESK_TOP,
            DESK.z - 0.14 + Math.floor(i / 3) * 0.32,
          ]}
        />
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
