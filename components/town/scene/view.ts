import { NeutralToneMapping } from "three";

/** What both 3D views give to their canvas. */
export const VIEW = {
  shadows: "soft",
  camera: { fov: 42, near: 0.3, far: 420 },
  // Keeps the colors of the products, and only calms what is too bright.
  gl: { toneMapping: NeutralToneMapping, toneMappingExposure: 1 },
} as const;
