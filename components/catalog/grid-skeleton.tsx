import { GRID_CLASS } from "./product-grid";

/** The shape of product cards: picture, two lines of name, price, button. */
export default function GridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className={GRID_CLASS}>
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="flex flex-col gap-2 motion-safe:animate-pulse"
        >
          <div className="aspect-square rounded-tile bg-muted" />
          <div className="h-4 w-full rounded bg-muted" />
          <div className="h-4 w-2/3 rounded bg-muted" />
          <div className="h-6 w-24 rounded bg-muted" />
          <div className="h-11 rounded-full bg-muted" />
        </div>
      ))}
    </div>
  );
}
