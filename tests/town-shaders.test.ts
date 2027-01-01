import { ShaderLib } from "three";
import { expect, test } from "vitest";
import { PAPER_MATERIAL } from "@/components/town/models/paper-model";
import { STEADY } from "@/components/town/scene/steady";

/** What three.js gives to `onBeforeCompile`, before it fills in its parts. */
const shaderOf = (name: "basic" | "lambert") =>
  ({ fragmentShader: ShaderLib[name].fragmentShader }) as any;

test("giấy hỏi bóng đổ ở bốn góc trước, và bỏ qua mặt khuất nắng", () => {
  const shader = shaderOf("lambert");
  PAPER_MATERIAL.onBeforeCompile(shader, null as any);
  const code: string = shader.fragmentShader;
  const early = code.indexOf("if ( shadow > 0.1 && shadow < 0.9 )");
  // Before the 16 places of three.js, or it saves nothing.
  expect(early).toBeGreaterThan(code.indexOf("SHADOWMAP_TYPE_PCF_SOFT"));
  expect(early).toBeLessThan(code.indexOf("vec2 f = fract("));
  expect(code).toContain(
    "receiveShadow && dot( geometryNormal, directLight.direction ) > 0.0",
  );
});

test.each(["basic", "lambert"] as const)(
  "chữ và hình trên vật liệu %s được lọc chín điểm",
  (name) => {
    const shader = shaderOf(name);
    STEADY.onBeforeCompile(shader, null as any);
    expect(shader.fragmentShader).toContain("mean / 9.0");
    expect(shader.fragmentShader).not.toContain("#include <map_fragment>");
  },
);
