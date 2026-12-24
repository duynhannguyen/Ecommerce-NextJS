"use client";

import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { GENERIC_ERROR } from "@/lib/generic-error";
import { setStock } from "@/server/actions/set-stock";
import { StockInputSchema } from "@/types/variant-schema";

type StockCellProps = {
  variantId: number;
  name: string;
  stock: number | null;
};

export function StockCell({ variantId, name, stock }: StockCellProps) {
  const id = useId();
  const [shown, setShown] = useState(stock);
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // What was typed, and the stock at the moment the admin started to type.
  // A ref, so that Enter and the blur after it save one time only.
  const edit = useRef<{ text: string; expected: number | null } | null>(null);

  useEffect(() => setShown(stock), [stock]);

  const restore = () => {
    edit.current = null;
    setDraft(null);
  };

  // Calls the action directly: under a stock filter the save can remove this
  // row, and the callbacks of useAction would then not run.
  const save = async () => {
    const current = edit.current;
    if (!current) return;
    const parsed = StockInputSchema.safeParse(current.text);
    if (!parsed.success) {
      restore();
      toast.error("Nhập số nguyên từ 0 đến 100000, hoặc để trống.");
      return;
    }
    if (parsed.data === current.expected) return restore();

    edit.current = null;
    setSaving(true);
    try {
      const result = await setStock({
        variantId,
        stock: parsed.data,
        expected: current.expected,
      });
      const data = result?.data;
      // Also set after a refusal: it carries the stock as it is now.
      if (data && "stock" in data && data.stock !== undefined) {
        setShown(data.stock);
      }
      if (data && "success" in data && data.success) {
        toast.success(data.success);
      } else {
        toast.error(data?.error ?? result?.serverError ?? GENERIC_ERROR);
      }
    } catch {
      toast.error(GENERIC_ERROR);
    } finally {
      setSaving(false);
      setDraft(null);
    }
  };

  return (
    <>
      <label htmlFor={id} className="sr-only">
        Tồn kho của phân loại {name}
      </label>
      <Input
        id={id}
        className="h-8 w-32"
        inputMode="numeric"
        autoComplete="off"
        placeholder="Chưa theo dõi"
        readOnly={saving}
        aria-busy={saving}
        value={draft ?? shown ?? ""}
        onChange={(e) => {
          const text = e.target.value;
          edit.current = {
            text,
            expected: edit.current ? edit.current.expected : shown,
          };
          setDraft(text);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            save();
          }
          if (e.key === "Escape") {
            e.preventDefault();
            restore();
          }
        }}
        onBlur={save}
      />
    </>
  );
}
