import type { ThreeEvent } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { BoxGeometry, InstancedMesh, Object3D } from "three";
import { pictureOf } from "@/lib/picture-of";
import { CATEGORY_PAPER, TOWN_COLORS } from "@/lib/town/colors";
import { lookOf } from "@/lib/town/product-look";
import type { Slot } from "@/lib/town/shelves";
import { isSoldOut, type LiveStock } from "@/lib/town/stock";
import type { ProductCard } from "@/server/catalog/types";
import { PAPER_MATERIAL } from "../models/paper-model";
import { OUT, pullOut, shelfModel, turnOnShelf } from "../models/shelf";
import { signTexture } from "../models/sign";
import Cover, { PLANE } from "./cover";
import { STEADY } from "./steady";

/** Takes the clicks of one place: a pen alone is hard to hit. */
const HIT = new BoxGeometry(0.74, 0.86, 0.46).translate(0, 0.43, 0);
/** A click, not the end of a drag that turned the view. */
export const isClick = (event: ThreeEvent<MouseEvent>) => event.delta <= 6;

const paperOf = (product: ProductCard) =>
  CATEGORY_PAPER[product.category?.color ?? "butter"];

let soldOutSign: ReturnType<typeof signTexture> | undefined;
/** One texture for all, made on first use: it needs the document. */
const soldOut = () =>
  (soldOutSign ??= signTexture(
    "Hết hàng",
    { paper: TOWN_COLORS.ink, ink: TOWN_COLORS.white },
    4,
  ));

/** The products on their places. The models are one draw call. */
export default function ProductShelf({
  slots,
  live,
  near,
  onPick,
}: {
  slots: Slot[];
  live: LiveStock;
  /** The slug of the product in reach. */
  near: string | null;
  onPick(slot: Slot): void;
}) {
  const hits = useRef<InstancedMesh>(null);
  const model = useMemo(() => shelfModel(slots), [slots]);
  useEffect(() => () => model.geometry.dispose(), [model]);
  const books = useMemo(
    () => slots.filter((s) => lookOf(s.product).kind === "book"),
    [slots],
  );

  useLayoutEffect(() => {
    pullOut(
      model,
      slots.findIndex((s) => s.product.slug === near),
    );
  }, [model, slots, near]);

  useLayoutEffect(() => {
    const mesh = hits.current;
    if (!mesh) return;
    const place = new Object3D();
    slots.forEach(({ position, rotationY }, index) => {
      place.position.set(...position);
      place.rotation.y = rotationY;
      place.updateMatrix();
      mesh.setMatrixAt(index, place.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [slots]);

  if (slots.length === 0) return null;
  return (
    <>
      <mesh
        geometry={model.geometry}
        material={PAPER_MATERIAL}
        castShadow
        receiveShadow
        raycast={() => null}
      />
      <instancedMesh
        key={slots.length}
        ref={hits}
        args={[HIT, undefined, slots.length]}
        visible={false}
        onClick={(event) => {
          if (!isClick(event) || event.instanceId === undefined) return;
          event.stopPropagation();
          onPick(slots[event.instanceId]);
        }}
      />
      {books.map(({ product, position: [x, y, z], rotationY }) => {
        const out = product.slug === near ? OUT : 0;
        return (
          <group
            key={product.id}
            position={[
              x + Math.sin(rotationY) * out,
              y,
              z + Math.cos(rotationY) * out,
            ]}
            rotation-y={turnOnShelf(rotationY, "book")}
          >
            <Cover
              url={pictureOf(product)}
              title={product.title}
              paper={paperOf(product)}
            />
          </group>
        );
      })}
      {slots
        .filter(({ product }) => isSoldOut(product, live))
        .map(({ product, position, rotationY }) => (
          <group key={product.id} position={position} rotation-y={rotationY}>
            <mesh
              geometry={PLANE}
              position={[0, 0.1, 0.27]}
              scale={[0.64, 0.16, 1]}
              raycast={() => null}
            >
              <meshBasicMaterial {...STEADY} map={soldOut()} toneMapped={false} />
            </mesh>
          </group>
        ))}
    </>
  );
}
