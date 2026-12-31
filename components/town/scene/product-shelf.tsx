import type { ThreeEvent } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  BoxGeometry,
  Color,
  Euler,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from "three";
import { pictureOf } from "@/lib/picture-of";
import { pictureShape } from "@/lib/tile-color";
import { CATEGORY_PAPER, TOWN_COLORS } from "@/lib/town/colors";
import type { Slot } from "@/lib/town/shelves";
import { isSoldOut, type LiveStock } from "@/lib/town/stock";
import type { ProductCard } from "@/server/catalog/types";
import { labelTexture, signTexture } from "../models/sign";
import { usePicture } from "./use-picture";

const BOX = new BoxGeometry(1, 1, 1);
const PLANE = new PlaneGeometry(1, 1);
const PAPER = new MeshLambertMaterial();
/** The nearest product comes out of the shelf. */
const OUT = 0.15;
/** A click, not the end of a drag that turned the view. */
export const isClick = (event: ThreeEvent<MouseEvent>) => event.delta <= 6;

type Body = { width: number; height: number; depth: number; cover: boolean };

/** A book, a notebook, or a paper card with the picture on it. */
function bodyOf(product: ProductCard): Body {
  const shape = pictureShape(product.category?.slug);
  if (shape.fit === "contain") {
    return { width: 0.66, height: 0.66, depth: 0.05, cover: false };
  }
  return shape.ratio === "2/3"
    ? { width: 0.48, height: 0.72, depth: 0.13, cover: true }
    : { width: 0.55, height: 0.73, depth: 0.08, cover: true };
}

const paperOf = (product: ProductCard) =>
  CATEGORY_PAPER[product.category?.color ?? "butter"];

function Picture({ product, body }: { product: ProductCard; body: Body }) {
  const { texture, failed } = usePicture(pictureOf(product));
  const label = useMemo(
    () => (failed ? labelTexture(product.title, paperOf(product)) : null),
    [failed, product],
  );
  useEffect(() => () => label?.dispose(), [label]);

  const image = texture?.image as { width: number; height: number } | undefined;
  const ratio = image ? image.width / image.height : 1;
  const wanted = body.width / body.height;
  useLayoutEffect(() => {
    if (!texture || !body.cover) return;
    // Fill the cover and cut what is too much, the same on both sides.
    const x = Math.min(1, wanted / ratio);
    const y = Math.min(1, ratio / wanted);
    texture.repeat.set(x, y);
    texture.offset.set((1 - x) / 2, (1 - y) / 2);
  }, [texture, body.cover, ratio, wanted]);

  const map = texture ?? label;
  if (!map) return null;
  const edge = body.cover ? 1 : 0.92;
  const whole = !texture || body.cover;
  return (
    <mesh
      key={map.uuid}
      geometry={PLANE}
      position={[0, body.height / 2, body.depth / 2 + 0.004]}
      scale={[
        body.width * edge * (whole ? 1 : Math.min(1, ratio)),
        body.height * edge * (whole ? 1 : Math.min(1, 1 / ratio)),
        1,
      ]}
      raycast={() => null}
    >
      <meshBasicMaterial map={map} toneMapped={false} />
    </mesh>
  );
}

let soldOutSign: ReturnType<typeof signTexture> | undefined;
/** One texture for all, made on first use: it needs the document. */
const soldOut = () =>
  (soldOutSign ??= signTexture(
    "Hết hàng",
    { paper: TOWN_COLORS.ink, ink: TOWN_COLORS.white },
    4,
  ));

/** The products on their places. The boxes are one draw call. */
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
  const boxes = useRef<InstancedMesh>(null);
  const bodies = useMemo(() => slots.map((s) => bodyOf(s.product)), [slots]);

  useLayoutEffect(() => {
    const mesh = boxes.current;
    if (!mesh) return;
    const matrix = new Matrix4();
    slots.forEach(({ product, position, rotationY }, index) => {
      const { width, height, depth } = bodies[index];
      const out = product.slug === near ? OUT : 0;
      matrix.compose(
        new Vector3(
          position[0] + Math.sin(rotationY) * out,
          position[1] + height / 2,
          position[2] + Math.cos(rotationY) * out,
        ),
        new Quaternion().setFromEuler(new Euler(0, rotationY, 0)),
        new Vector3(width, height, depth),
      );
      mesh.setMatrixAt(index, matrix);
      const color = bodies[index].cover ? paperOf(product) : TOWN_COLORS.white;
      mesh.setColorAt(index, new Color(color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [slots, bodies, near]);

  if (slots.length === 0) return null;
  return (
    <>
      <instancedMesh
        key={slots.length}
        ref={boxes}
        args={[BOX, PAPER, slots.length]}
        castShadow
        onClick={(event) => {
          if (!isClick(event) || event.instanceId === undefined) return;
          event.stopPropagation();
          onPick(slots[event.instanceId]);
        }}
      />
      {slots.map(({ product, position, rotationY }, index) => (
        <group
          key={product.id}
          position={position}
          rotation-y={rotationY}
        >
          <group position-z={product.slug === near ? OUT : 0}>
            <Picture product={product} body={bodies[index]} />
          </group>
          {isSoldOut(product, live) && (
            <mesh
              geometry={PLANE}
              position={[0, 0.1, 0.27]}
              scale={[0.64, 0.16, 1]}
              raycast={() => null}
            >
              <meshBasicMaterial map={soldOut()} toneMapped={false} />
            </mesh>
          )}
        </group>
      ))}
    </>
  );
}
