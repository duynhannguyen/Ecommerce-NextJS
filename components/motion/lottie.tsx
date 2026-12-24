"use client";

import dynamic from "next/dynamic";
import type { LottieRefCurrentProps } from "lottie-react";
import { useRef, useState } from "react";

// The library reads `document` on import, and the server has none. The space
// of the animation is kept while it loads.
const Player = dynamic(() => import("lottie-react"), { ssr: false });

/** With reduced motion it does not play: one frame shows the end state. */
export default function Lottie({
  data,
  loop = true,
  className,
}: {
  data: { op: number };
  loop?: boolean;
  className: string;
}) {
  const player = useRef<LottieRefCurrentProps>(null);
  const [reduced] = useState(
    () =>
      typeof window !== "undefined" &&
      !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
  );
  return (
    <div aria-hidden="true" className={className}>
      <Player
        lottieRef={player}
        className="h-full"
        animationData={data}
        loop={loop}
        autoplay={!reduced}
        onDOMLoaded={() => {
          if (reduced) player.current?.goToAndStop(data.op - 1, true);
        }}
      />
    </div>
  );
}
