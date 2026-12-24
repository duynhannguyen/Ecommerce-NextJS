"use client";

// The parts of a product card that run in the browser. They share the chosen
// variant; the link, the name and the price stay in product-card.tsx.
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type MutableRefObject,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import CoverImage from "@/components/product/cover-image";
import StockTag from "@/components/product/stock-tag";
import Swatches from "@/components/product/swatches";
import { Button } from "@/components/ui/button";
import { cartIsFull, MAX_LINES, useCartStore } from "@/lib/client-store";
import { flyToCart } from "@/lib/motion/fly-to-cart";
import { MAX_QUANTITY } from "@/lib/pricing/quote";
import { maxToAdd, stockView } from "@/lib/stock";
import { pictureShape } from "@/lib/tile-color";
import { lineName } from "@/lib/variant-label";
import type { CategoryRef, VariantView } from "@/server/catalog/types";

type Choice = {
  title: string;
  href: string;
  variants: VariantView[];
  selected: VariantView;
  /** The customer chose a variant on this card. */
  changed: boolean;
  select(id: number): void;
  picture: MutableRefObject<HTMLSpanElement | null>;
};

const Context = createContext<Choice | null>(null);
const useChoice = () => useContext(Context)!;

const soldOut = (variant: VariantView) =>
  stockView(variant.stock).level === "out";

export function CardChoice({
  title,
  href,
  variants,
  children,
}: {
  title: string;
  href: string;
  variants: VariantView[];
  children: ReactNode;
}) {
  const [id, setId] = useState<number>();
  const picture = useRef<HTMLSpanElement>(null);
  const withPicture = variants.filter((v) => v.images.length > 0);
  const selected =
    variants.find((v) => v.id === id) ??
    withPicture.find((v) => !soldOut(v)) ??
    withPicture[0] ??
    variants[0];
  return (
    <Context.Provider
      value={{
        title,
        href,
        variants,
        selected,
        changed: id !== undefined,
        select: setId,
        picture,
      }}
    >
      {children}
    </Context.Provider>
  );
}

/** The width of a tile picture in the grid of product-grid.tsx. */
const gridSizes = (part: number) =>
  [
    `(min-width: 1408px) ${Math.round(292 * part)}px`,
    `(min-width: 1024px) calc((25vw - 60px) * ${part})`,
    `(min-width: 768px) calc((33vw - 64px) * ${part})`,
    `calc((50vw - 45px) * ${part})`,
  ].join(", ");

export function CardPicture({
  category,
  priority,
  eager,
}: {
  category: CategoryRef | null;
  priority: boolean;
  eager: boolean;
}) {
  const { title, selected, changed, picture } = useChoice();
  const shape = pictureShape(category?.slug);
  const image = selected.images[0];
  // The share of the tile width that a cover takes.
  const part = shape.fit === "contain" ? 1 : shape.ratio === "3/4" ? 0.75 : 0.67;
  return (
    <span
      ref={picture}
      className={soldOut(selected) ? "block opacity-55" : "block"}
    >
      <CoverImage
        {...shape}
        src={image?.url}
        alt={image?.alt ?? title}
        color={category?.color ?? "butter"}
        priority={priority}
        eager={eager}
        sizes={gridSizes(part)}
        fade={changed}
      >
        <StockTag stock={selected.stock} className="absolute left-2 top-2" />
      </CoverImage>
    </span>
  );
}

const noChanges = () => () => {};
/** False in the server HTML and until React runs, then true. */
const useInBrowser = () =>
  useSyncExternalStore(
    noChanges,
    () => true,
    () => false,
  );

/** The name of the chosen variant and, for two or more, the dots. */
export function CardVariants() {
  const { title, href, variants, selected, select } = useChoice();
  const inBrowser = useInBrowser();
  return (
    <>
      <p className="min-h-5 truncate text-xs text-muted-foreground">
        {selected.label !== title && selected.label}
      </p>
      <div className="min-h-7">
        {inBrowser && variants.length > 1 && (
          <Swatches
            label={`Phân loại của ${title}`}
            variants={variants}
            value={selected.id}
            onChange={select}
            moreHref={href}
          />
        )}
      </div>
    </>
  );
}

const ADD = "Thêm vào giỏ";
const ADDED_FOR = 1300;
const buttonClass =
  "mt-1.5 w-full px-2 motion-safe:transition-[color,background-color,transform] motion-safe:duration-300 motion-safe:ease-bounce-out motion-safe:hover:scale-[1.04] motion-safe:active:scale-95";

export function CardButton() {
  const { title, href, variants, selected, picture } = useChoice();
  const inBrowser = useInBrowser();
  const [added, setAdded] = useState<number>();
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);

  const name = lineName({
    title,
    variantName: selected.label,
    soleVariant: variants.length === 1,
  });

  if (soldOut(selected)) {
    return (
      <Button
        type="button"
        variant="secondary"
        disabled
        aria-label={`Hết hàng: ${name}`}
        className="mt-1.5 w-full bg-muted px-2 text-muted-foreground disabled:opacity-100"
      >
        Hết hàng
      </Button>
    );
  }

  // Without JavaScript a button would do nothing: the product page instead.
  if (!inBrowser) {
    return (
      <Button asChild className={buttonClass}>
        <a href={href} aria-label={`${ADD}: ${name}`}>
          {ADD}
        </a>
      </Button>
    );
  }

  const add = () => {
    const { id, stock } = selected;
    const { lines, add: addLine } = useCartStore.getState();
    if (cartIsFull(lines, id)) {
      toast.error(`Giỏ hàng chỉ chứa được ${MAX_LINES} món khác nhau.`);
      return;
    }
    const inCart = lines.find((line) => line.variantId === id)?.quantity ?? 0;
    // The stock of the page can be 60 seconds old. Checkout checks it again.
    if (inCart >= MAX_QUANTITY || maxToAdd(stock, inCart) === 0) {
      toast.error(
        stock !== null && stock <= MAX_QUANTITY
          ? `Tiệm chỉ còn ${stock}`
          : `Mỗi món chỉ mua tối đa ${MAX_QUANTITY}.`,
        // One message for many clicks.
        { id: `${href}#${id}` },
      );
      return;
    }
    addLine(id, 1);
    setAdded(id);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(undefined), ADDED_FOR);
    if (picture.current) void flyToCart(picture.current);
  };

  const label = added === selected.id ? "Đã thêm" : ADD;
  const view = stockView(selected.stock);
  const left = view.level === "low" ? `, ${view.label.toLowerCase()}` : "";
  return (
    <Button
      type="button"
      aria-label={`${label}: ${name}${left}`}
      onClick={add}
      className={buttonClass}
    >
      {label}
    </Button>
  );
}
