import { useEffect, useState } from "react";
import { SRGBColorSpace, TextureLoader, type Texture } from "three";

/** Small, and from our own address, so that WebGL may read it. */
export const pictureUrl = (url: string) =>
  `/_next/image?url=${encodeURIComponent(url)}&w=256&q=75`;

type Picture = { texture: Texture | null; failed: boolean };
const LOADING: Picture = { texture: null, failed: false };

/** Loads a picture for as long as something shows it. It never throws. */
export function usePicture(url: string | undefined): Picture {
  const [picture, setPicture] = useState(LOADING);
  useEffect(() => {
    if (!url) {
      setPicture({ texture: null, failed: true });
      return;
    }
    let gone = false;
    setPicture(LOADING);
    const texture = new TextureLoader().load(
      pictureUrl(url),
      (loaded) => {
        if (gone) return;
        loaded.colorSpace = SRGBColorSpace;
        loaded.anisotropy = 4;
        setPicture({ texture: loaded, failed: false });
      },
      undefined,
      () => !gone && setPicture({ texture: null, failed: true }),
    );
    return () => {
      gone = true;
      texture.dispose();
    };
  }, [url]);
  return picture;
}
