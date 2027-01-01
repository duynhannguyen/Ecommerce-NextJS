import { useEffect, useLayoutEffect, useMemo } from "react";
import { PlaneGeometry } from "three";
import { BOOK, BOOK_AT, BOOK_TURN } from "../models/products";
import { labelTexture } from "../models/sign";
import { STEADY } from "./steady";
import { usePicture } from "./use-picture";

export const PLANE = new PlaneGeometry(1, 1);
const SHAPE = BOOK.width / BOOK.height;

/**
 * The printed cover on the model of a book. It has the place and the turn of
 * that model, so both belong into the same group. Without a picture: the name.
 */
export default function Cover({
  url,
  title,
  paper,
}: {
  url: string | undefined;
  title: string;
  paper: string;
}) {
  const { texture, failed } = usePicture(url);
  const label = useMemo(
    () => (failed ? labelTexture(title, paper) : null),
    [failed, title, paper],
  );
  useEffect(() => () => label?.dispose(), [label]);

  useLayoutEffect(() => {
    if (!texture) return;
    // Fill the cover and cut what is too much, the same on both sides.
    const { width, height } = texture.image as HTMLImageElement;
    const ratio = width / height;
    const x = Math.min(1, SHAPE / ratio);
    const y = Math.min(1, ratio / SHAPE);
    texture.repeat.set(x, y);
    texture.offset.set((1 - x) / 2, (1 - y) / 2);
  }, [texture]);

  const map = texture ?? label;
  if (!map) return null;
  return (
    <group position={BOOK_AT} rotation={BOOK_TURN}>
      <mesh
        key={map.uuid}
        geometry={PLANE}
        position={[0, BOOK.height / 2, BOOK.depth / 2 + 0.003]}
        scale={[BOOK.width, BOOK.height, 1]}
        raycast={() => null}
      >
        <meshLambertMaterial {...STEADY} map={map} toneMapped={false} />
      </mesh>
    </group>
  );
}
