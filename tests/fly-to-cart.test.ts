// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { flyToCart } from "@/lib/motion/fly-to-cart";

type Run = { on: Element; frames: Keyframe[]; finish(): void; cancel: () => void };
let runs: Run[] = [];

/** jsdom has no Element.animate. */
const stubAnimate = () => {
  Element.prototype.animate = vi.fn(function (
    this: Element,
    frames: Keyframe[],
  ) {
    let finish!: () => void;
    let fail!: (error: Error) => void;
    const finished = new Promise<void>((resolve, reject) => {
      finish = resolve;
      fail = reject;
    });
    const cancel = () => fail(new Error("cancelled"));
    runs.push({ on: this, frames, finish, cancel });
    return { finished, cancel } as unknown as Animation;
  }) as unknown as typeof Element.prototype.animate;
};

const rect = (left: number, top: number, width: number, height: number) =>
  ({
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
  }) as DOMRect;

let source: HTMLElement;
let cart: HTMLElement;
let badge: HTMLElement;

const setUp = (cartRect = rect(900, 10, 100, 40)) => {
  document.body.innerHTML = `
    <div id="tile"><img id="cover" src="/a.webp" alt="Sách"></div>
    <button data-cart-target><span data-cart-badge>1</span></button>`;
  source = document.getElementById("tile")!;
  cart = document.querySelector("[data-cart-target]")!;
  badge = document.querySelector("[data-cart-badge]")!;
  source.querySelector("img")!.getBoundingClientRect = () =>
    rect(100, 400, 100, 150);
  cart.getBoundingClientRect = () => cartRect;
};

const clones = () => document.querySelectorAll<HTMLElement>("[data-fly]");
const flights = () =>
  runs.filter(({ frames }) => String(frames.at(-1)?.transform).includes("px"));
const bounces = () =>
  runs.filter(({ frames }) => frames.at(-1)?.transform === "scale(1)");

beforeEach(() => {
  runs = [];
  stubAnimate();
  setUp();
});
afterEach(() => {
  vi.useRealTimers();
  delete (Element.prototype as Partial<Element>).animate;
});

test("giảm chuyển động: không thêm gì vào body", async () => {
  const before = document.body.innerHTML;
  await flyToCart(source, { reduced: true });
  expect(document.body.innerHTML).toBe(before);
  expect(runs).toHaveLength(0);
});

test("không có giỏ trên trang thì vẫn resolve", async () => {
  cart.remove();
  await expect(flyToCart(source)).resolves.toBeUndefined();
  expect(clones()).toHaveLength(0);
});

test("không có ảnh thì vẫn resolve", async () => {
  source.innerHTML = "<span>Sách</span>";
  await expect(flyToCart(source)).resolves.toBeUndefined();
  expect(clones()).toHaveLength(0);
});

test("trình duyệt không có Element.animate", async () => {
  delete (Element.prototype as Partial<Element>).animate;
  await expect(flyToCart(source)).resolves.toBeUndefined();
  expect(clones()).toHaveLength(0);
});

test("animate ném lỗi thì ảnh bản sao vẫn được dọn", async () => {
  Element.prototype.animate = vi.fn(() => {
    throw new Error("boom");
  });
  await expect(flyToCart(source)).resolves.toBeUndefined();
  expect(clones()).toHaveLength(0);
});

test("bản sao chỉ là ảnh: ẩn với trình đọc màn hình, không chặn chuột", async () => {
  const done = flyToCart(source);
  const [clone] = Array.from(clones());
  const image = clone.querySelector("img")!;
  expect(clone.id).toBe("");
  expect(clone.getAttribute("aria-hidden")).toBe("true");
  expect(image.alt).toBe("");
  expect(clone.style.pointerEvents).toBe("none");
  expect(clone.style.position).toBe("fixed");
  // Three points: the middle one is higher than the straight line.
  const [{ frames }] = flights();
  expect(frames).toHaveLength(3);
  expect(frames[1].transform).toContain("rotate(-14deg)");
  expect(frames[2].transform).toBe("translate(800px, -445px) scale(0.1)");
  flights()[0].finish();
  await done;
  expect(clones()).toHaveLength(0);
});

test("ảnh bay mang theo nền ô: nền trang tối không nuốt ảnh bút", async () => {
  source.style.backgroundColor = "rgb(190, 238, 212)";
  source.querySelector("img")!.style.mixBlendMode = "multiply";
  const done = flyToCart(source);
  const [clone] = Array.from(clones());
  expect(clone.style.backgroundColor).toBe("rgb(190, 238, 212)");
  // The blend is inside the copy. On the copy it would darken into the page.
  expect(clone.style.mixBlendMode).toBe("");
  expect(clone.querySelector("img")!.style.mixBlendMode).toBe("multiply");
  flights()[0].finish();
  await done;
});

test("giỏ cuộn khỏi màn hình thì điểm đến được kéo vào trong màn hình", async () => {
  setUp(rect(2000, -600, 100, 40));
  const done = flyToCart(source);
  const x = window.innerWidth - 150;
  expect(flights()[0].frames[2].transform).toBe(
    `translate(${x}px, -475px) scale(0.1)`,
  );
  flights()[0].finish();
  await done;
});

test("số trên giỏ chỉ nảy khi ảnh tới nơi", async () => {
  const done = flyToCart(source);
  expect(bounces()).toHaveLength(0);
  flights()[0].finish();
  await done;
  expect(bounces()).toHaveLength(1);
  expect(bounces()[0].on).toBe(badge);
});

test("rời trang giữa chừng: dọn ngay, không nảy", async () => {
  const done = flyToCart(source);
  window.dispatchEvent(new Event("pagehide"));
  await done;
  expect(clones()).toHaveLength(0);
  expect(bounces()).toHaveLength(0);
});

test("animation không bao giờ xong thì vẫn resolve và dọn", async () => {
  vi.useFakeTimers();
  const done = flyToCart(source);
  await vi.advanceTimersByTimeAsync(2000);
  await done;
  expect(clones()).toHaveLength(0);
});

test("10 lần gọi song song: tối đa 5 bản sao, xong thì không còn", async () => {
  const all = Array.from({ length: 10 }, () => flyToCart(source));
  expect(clones()).toHaveLength(5);
  for (const run of flights()) run.finish();
  await Promise.all(all);
  expect(clones()).toHaveLength(0);
});

test("mặc định đọc prefers-reduced-motion của máy", async () => {
  window.matchMedia = vi.fn(() => ({ matches: true }) as MediaQueryList);
  await flyToCart(source);
  expect(clones()).toHaveLength(0);
  expect(window.matchMedia).toHaveBeenCalledWith(
    "(prefers-reduced-motion: reduce)",
  );
  delete (window as Partial<Window>).matchMedia;
});
