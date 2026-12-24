import Image from "next/image";
import { formatPrice } from "@/lib/format-price";
import type { OrderLine } from "@/server/orders/list";

export default function OrderLines({ lines }: { lines: OrderLine[] }) {
  return (
    <ul className="divide-y">
      {lines.map((line) => (
        <li key={line.id} className="flex gap-3 py-2">
          {line.image ? (
            <Image
              src={line.image}
              width={48}
              height={48}
              alt=""
              className="h-12 w-12 shrink-0 rounded-md object-cover"
            />
          ) : (
            <div
              aria-hidden="true"
              className="h-12 w-12 shrink-0 rounded-md bg-muted"
            />
          )}
          <div className="min-w-0 flex-1 break-words text-sm">
            <p className="font-medium">{line.title}</p>
            <p className="text-muted-foreground">{line.variantName}</p>
            <p className="tabular-nums">
              {line.unitPrice === null
                ? "Không lưu giá"
                : formatPrice(line.unitPrice)}{" "}
              × {line.quantity}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
