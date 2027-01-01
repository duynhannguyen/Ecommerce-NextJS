import type { Material } from "three";

/**
 * For the material of a picture or of text. From far away, one point of the
 * screen covers many points of the picture, and the letters would flicker with
 * each step. This takes the mean of nine places in that point of the screen.
 */
export const STEADY: Pick<Material, "onBeforeCompile"> = {
  onBeforeCompile(shader) {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      /* glsl */ `
      #ifdef USE_MAP
        vec2 stepX = dFdx(vMapUv) / 3.0;
        vec2 stepY = dFdy(vMapUv) / 3.0;
        vec4 mean = vec4(0.0);
        for (int i = -1; i <= 1; i++)
          for (int j = -1; j <= 1; j++)
            mean += textureGrad(
              map, vMapUv + float(i) * stepX + float(j) * stepY, stepX, stepY
            );
        diffuseColor *= mean / 9.0;
      #endif
      `,
    );
  },
};
