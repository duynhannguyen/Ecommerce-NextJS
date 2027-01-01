import { CanvasTexture, SRGBColorSpace } from "three";
import { TOWN_COLORS } from "@/lib/town/colors";

const HEIGHT = 200;

/** The font family of the headings: next/font gives it a name of its own. */
const displayFont = () =>
  getComputedStyle(document.documentElement)
    .getPropertyValue("--font-display")
    .trim() || "sans-serif";

/** Text on paper. A long name gets smaller letters, never a cut. */
export function signTexture(
  text: string,
  colors: { paper: string; ink: string },
  ratio = 2.4 / 0.47,
): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.height = HEIGHT;
  canvas.width = Math.round(HEIGHT * ratio);
  const context = canvas.getContext("2d")!;
  const family = displayFont();
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;

  const draw = () => {
    context.fillStyle = colors.paper;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = colors.ink;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = `700 138px ${family}`;
    const room = (canvas.width * 0.92) / context.measureText(text).width;
    context.font = `700 ${Math.floor(138 * Math.min(1, room))}px ${family}`;
    context.fillText(text, canvas.width / 2, HEIGHT * 0.56);
    texture.needsUpdate = true;
  };
  draw();
  // Again when the font is there. A failure keeps the first drawing.
  document.fonts?.load(`700 138px ${family}`, text).then(draw, () => {});
  return texture;
}

/** The name of a product, for a picture that did not load. */
export function labelTexture(text: string, paper: string): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 384;
  const context = canvas.getContext("2d")!;
  context.fillStyle = paper;
  context.fillRect(0, 0, 256, 384);
  context.fillStyle = TOWN_COLORS.ink;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = `700 34px ${displayFont()}`;
  const lines: string[] = [];
  for (const word of text.split(/\s+/)) {
    const longer = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
    if (lines.length && context.measureText(longer).width <= 224) {
      lines[lines.length - 1] = longer;
    } else {
      lines.push(word);
    }
  }
  const shown = lines.slice(0, 8);
  shown.forEach((line, i) =>
    context.fillText(line, 128, 192 + (i - (shown.length - 1) / 2) * 40, 236),
  );
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
