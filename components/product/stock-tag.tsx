import { stockView } from "@/lib/stock";
import { cn } from "@/lib/utils";

/** "Còn N" when few are left. Nothing otherwise. */
export default function StockTag({
  stock,
  className,
}: {
  stock: number | null;
  className?: string;
}) {
  const view = stockView(stock);
  if (view.level !== "low") return null;
  return (
    <span
      className={cn(
        "rounded-full bg-warning px-2.5 py-0.5 text-xs font-semibold text-warning-foreground",
        className,
      )}
    >
      {view.label}
    </span>
  );
}
