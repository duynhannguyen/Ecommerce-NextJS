"use client";

import { ArrowDown, ArrowUp, Pencil, Trash } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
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
import { runWithToast } from "@/lib/run-with-toast";
import { deleteCategory } from "@/server/actions/delete-category";
import { reorderCategories } from "@/server/actions/reorder-categories";
import CategoryForm, { type CategoryRow } from "./category-form";

type Row = CategoryRow & { products: number };

export default function CategoryList({ categories }: { categories: Row[] }) {
  const [editingId, setEditingId] = useState<number | null>(null);
  // A new key empties the form after a category was created.
  const [created, setCreated] = useState(0);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<Row | null>(null);
  const editing = categories.find((row) => row.id === editingId);

  const run = async (...args: Parameters<typeof runWithToast>) => {
    setBusy(true);
    await runWithToast(...args);
    setBusy(false);
  };
  const move = (id: number, direction: "up" | "down") =>
    run("Đang lưu...", () => reorderCategories({ id, direction }));
  const remove = (id: number) => {
    setDeleting(null);
    run("Đang xóa danh mục...", () => deleteCategory({ id }));
  };

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle as="h1">Danh mục</CardTitle>
          <CardDescription>
            Thứ tự ở đây là thứ tự khách thấy. Chỉ xóa được danh mục không còn
            sản phẩm.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {categories.length === 0 && <p>Chưa có danh mục nào.</p>}
          <ol className="flex flex-col divide-y">
            {categories.map((row, index) => (
              <li
                key={row.id}
                className="flex flex-col gap-2 py-3 md:flex-row md:items-center"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  {row.image && (
                    <Image
                      src={row.image}
                      alt=""
                      width={40}
                      height={40}
                      className="h-10 w-10 rounded-md object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-medium [overflow-wrap:anywhere]">
                      {row.name}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      /categories/{row.slug} · {row.products} sản phẩm
                    </p>
                  </div>
                </div>
                <div className="flex justify-end gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-11 w-11 p-0"
                    aria-label={`Đưa danh mục ${row.name} lên`}
                    disabled={busy || index === 0}
                    onClick={() => move(row.id, "up")}
                  >
                    <ArrowUp aria-hidden="true" className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-11 w-11 p-0"
                    aria-label={`Đưa danh mục ${row.name} xuống`}
                    disabled={busy || index === categories.length - 1}
                    onClick={() => move(row.id, "down")}
                  >
                    <ArrowDown aria-hidden="true" className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-11 w-11 p-0"
                    aria-label={`Sửa danh mục ${row.name}`}
                    disabled={busy}
                    onClick={() => setEditingId(row.id)}
                  >
                    <Pencil aria-hidden="true" className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-11 w-11 p-0"
                    aria-label={`Xóa danh mục ${row.name}`}
                    disabled={busy}
                    onClick={() => setDeleting(row)}
                  >
                    <Trash aria-hidden="true" className="h-4 w-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      <Dialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xóa danh mục {deleting?.name}?</DialogTitle>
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
              Xóa danh mục
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <CategoryForm
        key={editing ? editing.id : `new-${created}`}
        category={editing}
        onSaved={() => {
          if (editing) setEditingId(null);
          else setCreated((value) => value + 1);
        }}
        onCancel={() => setEditingId(null)}
      />
    </div>
  );
}
