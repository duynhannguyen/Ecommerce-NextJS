import { formatPrice } from "@/lib/format-price";
import { cn } from "@/lib/utils";

/** `listPrice` shows struck through, and only when it is higher. */
export default function Price({
  value,
  listPrice,
  size = "md",
}: {
  value: number;
  listPrice?: number;
  size?: "md" | "lg";
}) {
  const reduced = listPrice !== undefined && listPrice > value;
  return (
    <p
      className={cn(
        "flex flex-wrap items-baseline gap-x-2 font-display font-bold tabular-nums leading-tight",
        size === "lg" ? "text-3xl" : "text-xl",
      )}
    >
      <span className={cn(reduced && "text-sale")}>{formatPrice(value)}</span>
      {reduced && (
        <s className="text-sm font-medium text-muted-foreground">
          <span className="sr-only">Giá gốc </span>
          {formatPrice(listPrice)}
        </s>
      )}
    </p>
  );
}
