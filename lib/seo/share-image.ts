// What the two share images have in common.
//
// satori and sharp, not next/og: in Next.js 14.2 next/og throws "Invalid URL"
// on Windows with Node 22, so `next build` fails on a Windows machine.
import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { ReactNode } from "react";
import satori from "satori";
import sharp from "sharp";
import type { CategoryColor } from "@/server/catalog/types";

export const SHARE_SIZE = { width: 1200, height: 630 };

export const BRAND = { blue: "#2453E6", yellow: "#FFD640", ink: "#17255A" };

export const TILE_COLORS: Record<CategoryColor, string> = {
  butter: "#FFE9A3",
  pink: "#FFC4D3",
  mint: "#BDEED4",
  sky: "#C5E2FF",
  yellow: BRAND.yellow,
};

// Both weights have the Vietnamese accents. Each path is one literal, so that
// the build copies the file into the deployment.
async function fonts() {
  const [regular, bold] = await Promise.all([
    readFile(join(process.cwd(), "assets/fonts/BeVietnamPro-Regular.ttf")),
    readFile(join(process.cwd(), "assets/fonts/BeVietnamPro-Bold.ttf")),
  ]);
  const font = (data: Buffer, weight: 400 | 700) => ({
    name: "Be Vietnam Pro",
    data,
    weight,
    style: "normal" as const,
  });
  return [font(regular, 400), font(bold, 700)];
}

/** A PNG response. The price can change, so caches keep it for one hour. */
export async function shareImage(element: ReactNode): Promise<Response> {
  const svg = await satori(element, { ...SHARE_SIZE, fonts: await fonts() });
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return new Response(new Uint8Array(png), {
    headers: {
      "content-type": "image/png",
      // Without s-maxage the CDN does not keep the picture.
      "cache-control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
