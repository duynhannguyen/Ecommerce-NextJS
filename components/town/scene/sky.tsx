import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  BackSide,
  Color,
  MeshBasicMaterial,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type Group,
} from "three";
import { TOWN_LIGHT } from "@/lib/town/colors";
import { clouds, land } from "../models/land";
import { PAPER_MATERIAL } from "../models/paper-model";
import { calm } from "./calm";

const DOME = new SphereGeometry(200, 32, 16);
/** Where the sun stands from the visitor. The lights use the same place. */
export const SUN = { x: 13, y: 17, z: 11 };

/**
 * After the town. The graphics card does no work for a point of the sky that
 * something nearer covers already.
 */
const LAST = 2;

const VERTEX = /* glsl */ `
  varying vec3 vWay;
  void main() {
    vWay = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const FRAGMENT = /* glsl */ `
  uniform vec3 uHaze, uMiddle, uTop, uDisc, uSun;
  uniform float uStars;
  varying vec3 vWay;
  float random(vec3 p) {
    return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  }
  void main() {
    vec3 way = normalize(vWay);
    float up = max(way.y, 0.0);
    vec3 color = mix(uHaze, uMiddle, smoothstep(0.02, 0.3, up));
    color = mix(color, uTop, smoothstep(0.25, 0.9, up));
    float near = max(dot(way, uSun), 0.0);
    color += uDisc * (pow(near, 14.0) * 0.14 + smoothstep(0.9985, 0.9992, near));
    vec3 cell = floor(way * 70.0);
    float star = step(0.988, random(cell));
    color += star * uStars * smoothstep(0.05, 0.3, up)
      * smoothstep(0.35, 0.05, length(fract(way * 70.0) - 0.5));
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

/** The sky, the clouds and the hills around the town. Nobody walks there. */
export default function Sky({ night }: { night: boolean }) {
  const look = TOWN_LIGHT[night ? "night" : "day"];
  const dome = useMemo(
    () =>
      new ShaderMaterial({
        side: BackSide,
        depthWrite: false,
        fog: false,
        toneMapped: false,
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: {
          uHaze: { value: new Color(look.haze) },
          uMiddle: { value: new Color(look.middle) },
          uTop: { value: new Color(look.top) },
          uDisc: { value: new Color(look.disc) },
          uStars: { value: look.stars },
          uSun: { value: new Vector3(SUN.x, SUN.y, SUN.z).normalize() },
        },
      }),
    [look],
  );
  const white = useMemo(
    () =>
      new MeshBasicMaterial({
        color: look.cloud,
        vertexColors: true,
        fog: false,
      }),
    [look],
  );
  useEffect(() => () => dome.dispose(), [dome]);
  useEffect(() => () => white.dispose(), [white]);

  const drift = useRef<Group>(null);
  useFrame((_, delta) => {
    if (drift.current && !calm()) drift.current.rotation.y += delta * 0.004;
  });

  return (
    <>
      <fog attach="fog" args={[look.haze, 42, 190]} />
      <mesh
        geometry={DOME}
        material={dome}
        renderOrder={LAST + 2}
        raycast={() => null}
      />
      <group ref={drift}>
        <mesh
          geometry={clouds()}
          material={white}
          renderOrder={LAST + 1}
          raycast={() => null}
        />
      </group>
      <mesh
        geometry={land()}
        material={PAPER_MATERIAL}
        renderOrder={LAST}
        raycast={() => null}
      />
    </>
  );
}
