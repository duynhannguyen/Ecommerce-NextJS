import { cn } from "@/lib/utils";

/** "Còn 6/20 suất". It never says "đã bán": unpaid orders hold slots too. */
export default function SlotBar({
  slots,
  remaining,
  className,
}: {
  slots: number;
  remaining: number;
  className?: string;
}) {
  const left = Math.max(0, Math.min(remaining, slots));
  const percent = Math.round((left / slots) * 100);
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <p className="text-sm font-semibold tabular-nums">
        Còn {left}/{slots} suất
      </p>
      <div
        aria-hidden="true"
        className="h-2 w-full overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full bg-sale"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
