"use client";

import { ArrowDown, ArrowUp, Pencil, Trash } from "lucide-react";
import Image from "next/image";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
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
import { MAX_LIVE_BANNERS, type bannerStatus } from "@/lib/banner";
import { runWithToast } from "@/lib/run-with-toast";
import { cn } from "@/lib/utils";
import { deleteBanner } from "@/server/actions/delete-banner";
import { reorderBanners } from "@/server/actions/reorder-banners";
import { toggleBanner } from "@/server/actions/toggle-banner";
import BannerForm, { type BannerRow } from "./banner-form";

export type BannerListRow = BannerRow & {
  active: boolean;
  status: ReturnType<typeof bannerStatus>;
  runs: string;
};

const STATUS_LABELS: Record<BannerListRow["status"], string> = {
  live: "Đang chạy",
  scheduled: "Chờ đến giờ",
  ended: "Đã hết hạn",
  off: "Đang tắt",
};

const STATUS_TONES: Record<BannerListRow["status"], string> = {
  live: "bg-success text-success-foreground",
  scheduled: "bg-warning text-warning-foreground",
  ended: "bg-muted text-muted-foreground",
  off: "bg-muted text-muted-foreground",
};

const nameOf = (row: BannerListRow) => row.title || row.alt || `số ${row.id}`;

export default function BannerList({ banners }: { banners: BannerListRow[] }) {
  const [editingId, setEditingId] = useState<number | null>(null);
  // A new key empties the form after a banner was created.
  const [created, setCreated] = useState(0);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<BannerListRow | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const editing = banners.find((row) => row.id === editingId);
  const live = banners.filter((row) => row.status === "live").length;

  const run = async (...args: Parameters<typeof runWithToast>) => {
    setBusy(true);
    await runWithToast(...args);
    setBusy(false);
  };
  const move = (id: number, direction: "up" | "down") => {
    const seen = banners.map((row) => row.id);
    run("Đang lưu...", () => reorderBanners({ id, direction, seen }));
  };
  const toggle = (row: BannerListRow) =>
    run("Đang lưu...", () =>
      toggleBanner({ id: row.id, active: !row.active })
    );
  const remove = async (id: number) => {
    setDeleting(null);
    await run("Đang xóa banner...", () => deleteBanner({ id }));
    // The button that had the focus is gone with its row.
    listRef.current?.focus();
  };

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle as="h1">Banner</CardTitle>
          <CardDescription>
            Banner ở đầu trang chủ. Thứ tự ở đây là thứ tự khách thấy. Giờ là
            giờ Việt Nam.
          </CardDescription>
        </CardHeader>
        <CardContent
          ref={listRef}
          tabIndex={-1}
          role="group"
          aria-label="Danh sách banner"
          className="focus-visible:outline-none"
        >
          {live > MAX_LIVE_BANNERS && (
            <p role="status" className="mb-2 text-sm font-semibold text-warning">
              Chỉ {MAX_LIVE_BANNERS} banner đầu được hiện.
            </p>
          )}
          {banners.length === 0 && <p>Chưa có banner nào.</p>}
          <ol className="flex flex-col divide-y">
            {banners.map((row, index) => {
              const name = nameOf(row);
              return (
                <li
                  key={row.id}
                  className="flex flex-col gap-2 py-3 md:flex-row md:items-center md:gap-4"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <Image
                      src={row.imageUrl}
                      alt=""
                      width={56}
                      height={56}
                      className="h-14 w-14 shrink-0 rounded-md bg-muted object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium [overflow-wrap:anywhere]">
                        {name}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {row.href}
                      </p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 font-semibold",
                            STATUS_TONES[row.status]
                          )}
                        >
                          {STATUS_LABELS[row.status]}
                        </span>
                        {row.runs}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      className="h-11"
                      aria-label={
                        row.active ? `Tắt banner ${name}` : `Bật banner ${name}`
                      }
                      disabled={busy}
                      onClick={() => toggle(row)}
                    >
                      {row.active ? "Tắt" : "Bật"}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-11 w-11 p-0"
                      aria-label={`Đưa banner ${name} lên`}
                      disabled={busy || index === 0}
                      onClick={() => move(row.id, "up")}
                    >
                      <ArrowUp aria-hidden="true" className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-11 w-11 p-0"
                      aria-label={`Đưa banner ${name} xuống`}
                      disabled={busy || index === banners.length - 1}
                      onClick={() => move(row.id, "down")}
                    >
                      <ArrowDown aria-hidden="true" className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-11 w-11 p-0"
                      aria-label={`Sửa banner ${name}`}
                      disabled={busy}
                      onClick={() => setEditingId(row.id)}
                    >
                      <Pencil aria-hidden="true" className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-11 w-11 p-0"
                      aria-label={`Xóa banner ${name}`}
                      disabled={busy}
                      onClick={() => setDeleting(row)}
                    >
                      <Trash aria-hidden="true" className="h-4 w-4" />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ol>
        </CardContent>
      </Card>

      <Dialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="[overflow-wrap:anywhere]">
              Xóa banner {deleting && nameOf(deleting)}?
            </DialogTitle>
            <DialogDescription>Bạn không hoàn tác được.</DialogDescription>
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
              Xóa banner
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <BannerForm
        key={editing ? editing.id : `new-${created}`}
        banner={editing}
        onSaved={() => {
          if (editing) setEditingId(null);
          else setCreated((value) => value + 1);
        }}
        onCancel={() => setEditingId(null)}
      />
    </div>
  );
}
