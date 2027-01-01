let query: MediaQueryList | undefined;

/** The visitor asked for less movement. Read in each frame. */
export const calm = () =>
  (query ??= window.matchMedia("(prefers-reduced-motion: reduce)")).matches;
