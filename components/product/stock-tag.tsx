import { stockView } from "@/lib/stock";
import { cn } from "@/lib/utils";

/** "Còn N" when few are left, "Hết hàng" when sold out. Nothing otherwise. */
export default function StockTag({
  stock,
  className,
}: {
  stock: number | null;
  className?: string;
}) {
  const view = stockView(stock);
  if (view.level === "in") return null;
  return (
    <span
      className={cn(
        "rounded-full px-2.5 py-0.5 text-xs font-semibold",
        view.level === "out"
          ? "bg-ink text-ink-foreground"
          : "bg-warning text-warning-foreground",
        className,
      )}
    >
      {view.label}
    </span>
  );
}
