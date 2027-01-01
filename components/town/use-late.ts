import { useEffect, useRef, useState } from "react";

/**
 * Code that the first view does not need. It loads at once, but nothing waits
 * for it. When it is `wanted` and did not come yet, it loads again, and only
 * then an error counts. `load` must stay the same function.
 */
export function useLate<T>(
  load: () => Promise<T>,
  wanted: boolean,
  onFail: () => void,
): T | null {
  const [value, setValue] = useState<T | null>(null);
  const fail = useRef(onFail);
  fail.current = onFail;
  const missing = value === null;
  useEffect(() => {
    if (!missing) return;
    let live = true;
    load().then(
      (loaded) => live && setValue(() => loaded),
      () => live && wanted && fail.current(),
    );
    return () => {
      live = false;
    };
  }, [load, wanted, missing]);
  return value;
}
