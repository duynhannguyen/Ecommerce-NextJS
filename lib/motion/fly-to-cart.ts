const DURATION = 620;
/** More clicks than this add to the cart, without one more picture. */
const MAX_FLYING = 5;

/** The middle of the cart button, held inside the screen. */
function endPoint(target: Element) {
  const { left, top, width, height } = target.getBoundingClientRect();
  const within = (value: number, max: number) =>
    Math.min(Math.max(value, 0), max);
  return {
    x: within(left + width / 2, window.innerWidth),
    y: within(top + height / 2, window.innerHeight),
  };
}

/** The colour of the tile behind a picture, or "" on a bare page. */
function tileColor(picture: Element) {
  for (let node = picture.parentElement; node; node = node.parentElement) {
    if (node === document.body) break;
    const color = getComputedStyle(node).backgroundColor;
    if (color && color !== "transparent" && color !== "rgba(0, 0, 0, 0)") {
      return color;
    }
  }
  return "";
}

/**
 * A copy of the picture in `from` flies into `[data-cart-target]`. It always
 * resolves and removes the copy. The cart itself does not wait for it.
 */
export async function flyToCart(
  from: HTMLElement,
  opts: { reduced?: boolean } = {},
): Promise<void> {
  const reduced =
    opts.reduced ??
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ??
    false;
  const target = document.querySelector("[data-cart-target]");
  const picture = from.querySelector("img");
  if (reduced || !target || !picture) return;
  if (document.querySelectorAll("[data-fly]").length >= MAX_FLYING) return;

  const box = picture.getBoundingClientRect();
  const image = picture.cloneNode() as HTMLImageElement;
  // The file that is on the screen: no second request.
  if (picture.currentSrc) image.src = picture.currentSrc;
  for (const name of ["id", "srcset", "sizes", "loading", "class", "style"]) {
    image.removeAttribute(name);
  }
  const style = getComputedStyle(picture);
  image.alt = "";
  Object.assign(image.style, {
    width: "100%",
    height: "100%",
    maxWidth: "none",
    objectFit: style.objectFit || "cover",
    // The white of a pen picture stays invisible on the way too.
    mixBlendMode: style.mixBlendMode || "normal",
  });
  // The picture takes its tile with it: over a dark page a blend has nothing
  // light to blend into.
  const copy = document.createElement("div");
  copy.append(image);
  copy.setAttribute("aria-hidden", "true");
  copy.setAttribute("data-fly", "");
  Object.assign(copy.style, {
    position: "fixed",
    left: `${box.left}px`,
    top: `${box.top}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
    backgroundColor: tileColor(picture),
    overflow: "hidden",
    borderRadius: "6px",
    pointerEvents: "none",
    zIndex: "60",
  });

  let landed = false;
  let animation: Animation | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  // A full page change. The back button can bring this page back as it was.
  const leave = () => animation?.cancel();
  try {
    document.body.append(copy);
    const end = endPoint(target);
    const x = end.x - (box.left + box.width / 2);
    const y = end.y - (box.top + box.height / 2);
    animation = copy.animate(
      [
        { transform: "none", opacity: 1 },
        {
          transform: `translate(${x * 0.4}px, ${y * 0.4 - 30}px) scale(0.7) rotate(-14deg)`,
          opacity: 1,
        },
        { transform: `translate(${x}px, ${y}px) scale(0.1)`, opacity: 0.3 },
      ],
      {
        duration: DURATION,
        easing: "cubic-bezier(.4,0,.2,1)",
        fill: "forwards",
      },
    );
    window.addEventListener("pagehide", leave);
    await Promise.race([
      animation.finished,
      // An animation that never finishes must not keep the copy.
      new Promise((resolve) => (timer = setTimeout(resolve, DURATION * 2))),
    ]);
    landed = true;
  } catch {
    // No Element.animate, or the flight was stopped.
  } finally {
    clearTimeout(timer);
    window.removeEventListener("pagehide", leave);
    copy.remove();
  }
  if (landed) bounce(target);
}

function bounce(target: Element) {
  target
    .querySelector("[data-cart-badge]")
    ?.animate?.(
      [
        { transform: "scale(1)" },
        { transform: "scale(1.6)" },
        { transform: "scale(1)" },
      ],
      { duration: 420, easing: "ease-out" },
    );
}
