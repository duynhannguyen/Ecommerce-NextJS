import { ShaderChunk, type WebGLProgramParametersWithUniforms } from "three";

/** Replaces code of three.js. Another version of it can have other code. */
function swap(code: string, from: string, to: string): string {
  if (!code.includes(from)) throw new Error(`three.js has no "${from}"`);
  return code.replace(from, to);
}

const SOFT = "#elif defined( SHADOWMAP_TYPE_PCF_SOFT )";
const AFTER_SOFT = "#elif defined( SHADOWMAP_TYPE_VSM )";
/**
 * three.js reads the shadow at 16 places for each point of the screen. That is
 * only for the soft edge. Where the four corners of these places agree, there
 * is no edge, and their answer is enough.
 */
const SHADOW = swap(
  swap(
    ShaderChunk.shadowmap_pars_fragment,
    SOFT,
    `${SOFT}
      vec4 reach = vec4( -1.5, -1.5, 1.5, 1.5 ) / shadowMapSize.xyxy;
      shadow = 0.25 * (
        texture2DCompare( shadowMap, shadowCoord.xy + reach.xy, shadowCoord.z ) +
        texture2DCompare( shadowMap, shadowCoord.xy + reach.zy, shadowCoord.z ) +
        texture2DCompare( shadowMap, shadowCoord.xy + reach.xw, shadowCoord.z ) +
        texture2DCompare( shadowMap, shadowCoord.xy + reach.zw, shadowCoord.z )
      );
      if ( shadow > 0.1 && shadow < 0.9 ) {
`,
  ),
  AFTER_SOFT,
  `}
    ${AFTER_SOFT}`,
);

const ASKS =
  "( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap";
/** A side that looks away from the sun is dark without a shadow. */
const LIGHTS = swap(
  ShaderChunk.lights_fragment_begin,
  ASKS,
  ASKS.replace(
    "receiveShadow",
    "receiveShadow && dot( geometryNormal, directLight.direction ) > 0.0",
  ),
);

/** For `onBeforeCompile`: the same picture with much less work. */
export function quickShadow(shader: WebGLProgramParametersWithUniforms) {
  shader.fragmentShader = swap(
    swap(shader.fragmentShader, "#include <shadowmap_pars_fragment>", SHADOW),
    "#include <lights_fragment_begin>",
    LIGHTS,
  );
}
