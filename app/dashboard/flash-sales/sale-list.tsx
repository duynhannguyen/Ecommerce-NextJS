"use client";

import { Pencil, Trash } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SALE_STATUS_NAMES, type SaleStatus } from "@/lib/flash-sale";
import { runWithToast } from "@/lib/run-with-toast";
import { cn } from "@/lib/utils";
import { deleteFlashSale } from "@/server/actions/delete-flash-sale";
import { toggleFlashSale } from "@/server/actions/toggle-flash-sale";

export type SaleListRow = {
  id: number;
  name: string;
  active: boolean;
  status: SaleStatus;
  runs: string;
  products: number;
  /** The units that orders hold. */
  taken: number;
  /** null: some product has no limit. */
  slots: number | null;
};

const TONES: Record<SaleStatus, string> = {
  running: "bg-success text-success-foreground",
  upcoming: "bg-warning text-warning-foreground",
  ended: "bg-muted text-muted-foreground",
  off: "bg-muted text-muted-foreground",
};

export default function SaleList({ sales }: { sales: SaleListRow[] }) {
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<SaleListRow | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const run = async (...args: Parameters<typeof runWithToast>) => {
    setBusy(true);
    await runWithToast(...args);
    setBusy(false);
  };
  const remove = async (id: number) => {
    setDeleting(null);
    await run("Đang xóa đợt sale...", () => deleteFlashSale({ id }));
    // The button that had the focus is gone with its row.
    listRef.current?.focus();
  };

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle as="h1">Flash sale</CardTitle>
            <CardDescription>
              Giá sale có giờ và có số suất thật. Giờ là giờ Việt Nam.
            </CardDescription>
          </div>
          <Link
            href="/dashboard/flash-sales/new"
            className={cn(buttonVariants(), "h-11")}
          >
            Tạo đợt mới
          </Link>
        </CardHeader>
        <CardContent
          ref={listRef}
          tabIndex={-1}
          role="group"
          aria-label="Danh sách đợt flash sale"
          className="focus-visible:outline-none"
        >
          {sales.length === 0 && <p>Chưa có đợt flash sale nào.</p>}
          <ul className="flex flex-col divide-y">
            {sales.map((sale) => (
              <li
                key={sale.id}
                className="flex flex-col gap-2 py-3 md:flex-row md:items-center md:gap-4"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-medium [overflow-wrap:anywhere]">
                    {sale.name}
                  </p>
                  <p className="text-xs text-muted-foreground">{sale.runs}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 font-semibold",
                        TONES[sale.status]
                      )}
                    >
                      {SALE_STATUS_NAMES[sale.status]}
                    </span>
                    {sale.products} sản phẩm
                    <span>
                      {sale.slots === null
                        ? `${sale.taken} suất đã giữ, có sản phẩm không giới hạn`
                        : `${sale.taken}/${sale.slots} suất đã giữ`}
                    </span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11"
                    aria-label={
                      sale.active
                        ? `Tắt đợt ${sale.name}`
                        : `Bật đợt ${sale.name}`
                    }
                    disabled={busy}
                    onClick={() =>
                      run("Đang lưu...", () =>
                        toggleFlashSale({ id: sale.id, active: !sale.active })
                      )
                    }
                  >
                    {sale.active ? "Tắt" : "Bật"}
                  </Button>
                  <Link
                    href={`/dashboard/flash-sales/${sale.id}`}
                    aria-label={`Sửa đợt ${sale.name}`}
                    className={cn(
                      buttonVariants({ variant: "ghost" }),
                      "h-11 w-11 p-0"
                    )}
                  >
                    <Pencil aria-hidden="true" className="h-4 w-4" />
                  </Link>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-11 w-11 p-0"
                    aria-label={`Xóa đợt ${sale.name}`}
                    disabled={busy}
                    onClick={() => setDeleting(sale)}
                  >
                    <Trash aria-hidden="true" className="h-4 w-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Dialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="[overflow-wrap:anywhere]">
              Xóa đợt {deleting?.name}?
            </DialogTitle>
            <DialogDescription>
              Bạn không hoàn tác được. Đợt đã có đơn hàng thì chỉ tắt được.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleting(null)}
            >
              Thôi
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => deleting && remove(deleting.id)}
            >
              Xóa đợt
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
