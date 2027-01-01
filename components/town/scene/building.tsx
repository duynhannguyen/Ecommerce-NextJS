import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { MeshBasicMaterial, MeshLambertMaterial, type Mesh } from "three";
import { TOWN_COLORS } from "@/lib/town/colors";
import type { Plot } from "@/lib/town/map";
import { crosses } from "@/lib/town/movement";
import type { Vec2 } from "@/lib/town/shelves";
import type { FacadeModel } from "../models/facades";
import { PAPER_MATERIAL } from "../models/paper-model";
import { signTexture } from "../models/sign";
import { isClick } from "./product-shelf";
import { STEADY } from "./steady";

const FADED = new MeshLambertMaterial({
  vertexColors: true,
  transparent: true,
  // Low, because the layers of a building add up. Cranes hide behind it.
  opacity: 0.08,
  depthWrite: false,
});
export const GLOW = new MeshBasicMaterial({ vertexColors: true });

export default function Building({
  plot,
  model,
  sign,
  night,
  position,
  onPick,
}: {
  plot: Plot;
  model: FacadeModel;
  sign: string;
  night: boolean;
  position: MutableRefObject<Vec2>;
  onPick(): void;
}) {
  const camera = useThree((state) => state.camera);
  const solid = useRef<Mesh>(null);
  const board = useRef<Mesh>(null);
  const lights = useRef<Mesh>(null);
  const [width, height] = model.signSize;
  const texture = useMemo(
    () =>
      signTexture(
        sign,
        { paper: TOWN_COLORS.ink, ink: TOWN_COLORS.white },
        width / height,
      ),
    [sign, width, height],
  );
  useEffect(() => () => texture.dispose(), [texture]);

  // A building must not hide the visitor.
  useFrame(() => {
    if (!solid.current || !board.current) return;
    const hides = crosses(camera.position, position.current, plot.box);
    solid.current.material = hides ? FADED : PAPER_MATERIAL;
    board.current.visible = !hides;
    if (lights.current) lights.current.visible = !hides;
  });

  return (
    <group
      position={[plot.center.x, 0, plot.center.z]}
      rotation-y={plot.rotationY}
      onClick={(event) => {
        if (!isClick(event)) return;
        event.stopPropagation();
        onPick();
      }}
    >
      <mesh
        ref={solid}
        geometry={model.solid}
        material={PAPER_MATERIAL}
        castShadow
        receiveShadow
      />
      <mesh
        ref={lights}
        geometry={model.glow}
        material={night ? GLOW : PAPER_MATERIAL}
      />
      <mesh ref={board} position={model.signAt}>
        <planeGeometry args={model.signSize} />
        <meshBasicMaterial {...STEADY} map={texture} toneMapped={false} />
      </mesh>
    </group>
  );
}
