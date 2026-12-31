import { useEffect, useLayoutEffect, useMemo } from "react";
import { PlaneGeometry } from "three";
import { labelTexture } from "../models/sign";
import { usePicture } from "./use-picture";

export const PLANE = new PlaneGeometry(1, 1);
/** `cover`: the picture fills the front. Else it keeps its shape on a card. */
export type Body = {
  width: number;
  height: number;
  depth: number;
  cover: boolean;
};

/** The picture on the front of a product. Without one: its name. */
export default function Picture({
  url,
  title,
  paper,
  body,
}: {
  url: string | undefined;
  title: string;
  paper: string;
  body: Body;
}) {
  const { texture, failed } = usePicture(url);
  const label = useMemo(
    () => (failed ? labelTexture(title, paper) : null),
    [failed, title, paper],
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
