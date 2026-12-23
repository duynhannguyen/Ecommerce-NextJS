// Product pictures for the share images. next/og cannot read .webp.
import "server-only";
import sharp from "sharp";
import { IMAGE_HOSTS } from "@/lib/image-hosts.mjs";

const TIMEOUT_MS = 5000;
/** The largest upload is 4 MB. */
const MAX_BYTES = 8 * 1024 * 1024;
const MAX_REDIRECTS = 3;

/** Only the hosts of next.config, over https: the address comes from the database. */
function allowed(address: string, base?: URL): URL | null {
  let url: URL;
  try {
    url = new URL(address, base);
  } catch {
    return null;
  }
  const ok =
    url.protocol === "https:" &&
    IMAGE_HOSTS.includes(url.hostname) &&
    !url.port &&
    !url.username &&
    !url.password;
  return ok ? url : null;
}

async function download(address: string): Promise<Buffer | null> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let url = allowed(address);
  for (let hop = 0; url && hop <= MAX_REDIRECTS; hop++) {
    // By hand, so that every redirect goes through the host list.
    const response = await fetch(url, {
      redirect: "manual",
      cache: "no-store",
      signal,
    });
    const location = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && location) {
      url = allowed(location, url);
      continue;
    }
    if (!response.ok || !response.body) return null;
    const chunks: Uint8Array[] = [];
    let size = 0;
    const reader = response.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return Buffer.concat(chunks);
      size += value.length;
      if (size > MAX_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  }
  return null;
}

/** The picture as a PNG data URL that fits the box, or null. */
export async function fetchPicture(
  address: string,
  width: number,
  height: number,
): Promise<{ src: string; width: number; height: number } | null> {
  try {
    const bytes = await download(address);
    if (!bytes) return null;
    const { data, info } = await sharp(bytes)
      .rotate()
      .resize(width, height, { fit: "inside" })
      .png()
      .toBuffer({ resolveWithObject: true });
    return {
      src: `data:image/png;base64,${data.toString("base64")}`,
      width: info.width,
      height: info.height,
    };
  } catch (error) {
    // Only the name: the message can hold the address.
    console.error("Could not load a share picture", {
      name: error instanceof Error ? error.name : typeof error,
    });
    return null;
  }
}
