"use client";

import { Pause, Play } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type PointerEvent,
} from "react";
import type { BannerView } from "@/lib/banner";
import { cn } from "@/lib/utils";
import BannerSlide from "./banner-slide";

const SLIDE_MS = 6000;
/** A scroll that is quiet for this long has arrived. */
const SETTLE_MS = 100;
/** The longest wait of setTimeout. */
const MAX_WAIT = 2 ** 31 - 1;

const reducedQuery = "(prefers-reduced-motion: reduce)";

/** False on the server: the first HTML has no controls. */
function useBrowserState() {
  const [state, setState] = useState({
    mounted: false,
    reduced: false,
    hidden: false,
  });
  useEffect(() => {
    const media = window.matchMedia(reducedQuery);
    const read = () =>
      setState({
        mounted: true,
        reduced: media.matches,
        hidden: document.hidden,
      });
    read();
    media.addEventListener("change", read);
    document.addEventListener("visibilitychange", read);
    return () => {
      media.removeEventListener("change", read);
      document.removeEventListener("visibilitychange", read);
    };
  }, []);
  return state;
}

/**
 * The banners in a row that snaps, so that a finger moves them and the first
 * one shows without JavaScript. The page is cached: the browser removes a
 * banner that ended since.
 */
export default function BannerCarousel({
  banners,
  fallback,
  sizes,
}: {
  banners: BannerView[];
  /** For when no banner is left. */
  fallback: BannerView | null;
  sizes?: string;
}) {
  const { mounted, reduced, hidden } = useBrowserState();
  // Undefined until the page runs: the server and the browser draw the same.
  const [now, setNow] = useState<number>();
  const live = banners.filter(
    ({ endsAt }) => !endsAt || now === undefined || Date.parse(endsAt) > now,
  );
  const shown = live.length ? live : fallback ? [fallback] : [];
  const count = shown.length;
  const nextEnd = Math.min(
    ...live.flatMap(({ endsAt }) => (endsAt ? [Date.parse(endsAt)] : [])),
  );

  useEffect(() => {
    if (now === undefined) {
      setNow(Date.now());
      return;
    }
    if (nextEnd === Infinity) return;
    const wait = Math.min(Math.max(nextEnd - Date.now(), 0), MAX_WAIT);
    const timer = setTimeout(() => setNow(Date.now()), wait);
    return () => clearTimeout(timer);
    // `hidden`: a timer can be late after the device sleeps.
  }, [now, nextEnd, hidden]);

  const [position, setPosition] = useState(0);
  const index = position < count ? position : 0;
  /** A slide plays its entrance only after a change, not at first paint. */
  const [changed, setChanged] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [touch, setTouch] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const settle = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(settle.current), []);
  // The row can scroll before the script runs, and then no event says so.
  useEffect(() => {
    const element = track.current;
    if (element?.clientWidth) {
      setPosition(Math.round(element.scrollLeft / element.clientWidth));
    }
  }, []);

  const many = mounted && count > 1;
  const playing =
    many && !reduced && !stopped && !hover && !focus && !touch && !hidden;

  const arrive = (next: number) => {
    if (next === index) return;
    setPosition(next);
    setChanged(true);
  };
  const goTo = (next: number) => {
    arrive(next);
    const element = track.current!;
    element.scrollTo({
      left: next * element.clientWidth,
      behavior: reduced ? "auto" : "smooth",
    });
  };

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => goTo((index + 1) % count), SLIDE_MS);
    return () => clearTimeout(timer);
  });

  const onScroll = () => {
    clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      const element = track.current;
      if (element?.clientWidth) {
        arrive(Math.round(element.scrollLeft / element.clientWidth));
      }
    }, SETTLE_MS);
  };

  // A finger also "enters", and does not leave until the next tap.
  const hold = (value: boolean) => (event: PointerEvent) => {
    if (event.pointerType === "mouse") setHover(value);
  };

  if (!count) return null;

  return (
    <section
      aria-roledescription={many ? "trình chiếu" : undefined}
      aria-label="Banner"
      className="relative h-full min-w-0 overflow-hidden rounded-tile"
      onPointerEnter={hold(true)}
      onPointerLeave={hold(false)}
      // The row must not move under a finger.
      onTouchStart={() => setTouch(true)}
      onTouchEnd={() => setTouch(false)}
      onTouchCancel={() => setTouch(false)}
      onFocus={() => setFocus(true)}
      onBlur={(event: FocusEvent) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocus(false);
      }}
    >
      <div
        ref={track}
        onScroll={onScroll}
        className="flex h-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {shown.map((banner, at) => (
          <div
            key={banner.id}
            data-slide
            data-enter={changed && at === index ? "" : undefined}
            role={count > 1 ? "group" : undefined}
            aria-roledescription={count > 1 ? "trang trình chiếu" : undefined}
            aria-label={
              count > 1 ? `Banner ${at + 1} trong ${count}` : undefined
            }
            className="h-full w-full shrink-0 snap-start snap-always"
            // React 18 does not know `inert`: it takes the attribute as text.
            {...((mounted && at !== index ? { inert: "" } : {}) as object)}
          >
            <BannerSlide banner={banner} priority={at === 0} sizes={sizes} />
          </div>
        ))}
      </div>
      {many && (
        <>
          <div className="absolute bottom-2 left-2 z-20 flex rounded-full bg-ink/70 text-ink-foreground">
            {!reduced && (
              <button
                type="button"
                aria-label={stopped ? "Chạy banner" : "Tạm dừng banner"}
                onClick={() => {
                  // To play is an order: the pointer and the focus on this
                  // button do not hold it.
                  if (stopped) {
                    setHover(false);
                    setFocus(false);
                  }
                  setStopped(!stopped);
                }}
                className={CONTROL}
              >
                {stopped ? (
                  <Play aria-hidden="true" className="size-4 fill-current" />
                ) : (
                  <Pause aria-hidden="true" className="size-4 fill-current" />
                )}
              </button>
            )}
            {shown.map((banner, at) => (
              <button
                key={banner.id}
                type="button"
                aria-label={`Banner ${at + 1} trong ${count}`}
                aria-current={at === index ? "true" : undefined}
                onClick={() => goTo(at)}
                className={CONTROL}
              >
                <span
                  className={cn(
                    "block h-2 rounded-full bg-current",
                    at === index ? "w-6" : "w-2 opacity-60",
                  )}
                />
              </button>
            ))}
          </div>
          <p className="sr-only" aria-live={playing ? "off" : "polite"}>
            {changed &&
              `Banner ${index + 1} trong ${count}: ${shown[index].title ?? shown[index].alt}`}
          </p>
        </>
      )}
    </section>
  );
}

const CONTROL =
  "grid size-11 place-items-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-current";
