"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  MAX_SALE_ITEMS,
  SALE_NAME_MAX,
  SALE_STATUS_NAMES,
  percentOff,
  type SaleStatus,
} from "@/lib/flash-sale";
import { formatPrice } from "@/lib/format-price";
import { GENERIC_ERROR } from "@/lib/generic-error";
import { saveFlashSale } from "@/server/actions/save-flash-sale";
import type { ProductChoice } from "./data";

export type SaleFormSale = {
  id: number;
  name: string;
  /** datetime-local text in Vietnam time. */
  startsAt: string;
  endsAt: string;
  status: SaleStatus;
  items: {
    productId: number;
    salePrice: number;
    slots: number | null;
    taken: number;
  }[];
};

type Line = {
  productId: number;
  salePrice: string;
  slots: string;
  /** The slots that orders already hold. */
  taken: number;
  /** The product was in the saved sale. */
  saved: boolean;
};

/** Every `_errors` text of the zod answer of the action. */
function validationMessages(errors: unknown): string[] {
  if (!errors || typeof errors !== "object") return [];
  return Object.entries(errors as Record<string, unknown>).flatMap(
    ([key, value]) =>
      key === "_errors" && Array.isArray(value)
        ? value.map(String)
        : validationMessages(value)
  );
}

const toNumber = (text: string) => (text.trim() === "" ? NaN : Number(text));

export default function SaleForm({
  products,
  sale,
}: {
  products: ProductChoice[];
  sale?: SaleFormSale;
}) {
  const router = useRouter();
  const [name, setName] = useState(sale?.name ?? "");
  const [startsAt, setStartsAt] = useState(sale?.startsAt ?? "");
  const [endsAt, setEndsAt] = useState(sale?.endsAt ?? "");
  const [lines, setLines] = useState<Line[]>(
    (sale?.items ?? []).map((item) => ({
      productId: item.productId,
      salePrice: String(item.salePrice),
      slots: item.slots === null ? "" : String(item.slots),
      taken: item.taken,
      saved: true,
    }))
  );
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{
    messages: string[];
    productId?: number;
  } | null>(null);

  const running = sale?.status === "running";
  const ended = sale?.status === "ended";
  const byId = new Map(products.map((product) => [product.id, product]));
  const chosen = new Set(lines.map((line) => line.productId));
  const found = search.trim()
    ? products
        .filter(
          (product) =>
            !chosen.has(product.id) &&
            product.title
              .toLowerCase()
              .includes(search.trim().toLowerCase())
        )
        .slice(0, 8)
    : [];

  const change = (productId: number, values: Partial<Line>) =>
    setLines((all) =>
      all.map((line) =>
        line.productId === productId ? { ...line, ...values } : line
      )
    );

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const result = await saveFlashSale({
        id: sale?.id,
        name,
        startsAt,
        endsAt,
        items: lines.map((line) => ({
          productId: line.productId,
          salePrice: toNumber(line.salePrice),
          slots: line.slots.trim() === "" ? null : toNumber(line.slots),
        })),
      });
      const data = result?.data;
      if (data?.success) {
        toast.success(data.success);
        if (sale) router.refresh();
        else router.push("/dashboard/flash-sales");
        return;
      }
      // What the admin typed stays: only the message shows.
      const messages = data?.error
        ? [data.error]
        : validationMessages(result?.validationErrors);
      setProblem({
        messages: messages.length > 0 ? messages : [result?.serverError ?? GENERIC_ERROR],
        productId: data && "productId" in data ? data.productId : undefined,
      });
    } catch {
      setProblem({ messages: [GENERIC_ERROR] });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h1">
          {sale ? `Sửa đợt ${sale.name}` : "Tạo đợt flash sale"}
        </CardTitle>
        <CardDescription>
          Giờ là giờ Việt Nam. Giá sale và số suất tính cho cả sản phẩm, chung
          cho mọi phân loại. Để trống số suất nếu không giới hạn.
          {sale && ` Trạng thái: ${SALE_STATUS_NAMES[sale.status]}.`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
          {ended && (
            <p role="status" className="text-sm font-semibold text-warning">
              Đợt này đã kết thúc, không sửa được.
            </p>
          )}
          {running && (
            <p role="status" className="text-sm font-semibold text-warning">
              Đợt đang chạy: bạn chỉ tăng được số suất, đổi giờ kết thúc và
              thêm sản phẩm. Giờ bắt đầu và giá sale đã khóa.
            </p>
          )}
          <div className="grid gap-4 md:grid-cols-3">
            <div className="flex flex-col gap-2 md:col-span-3">
              <Label htmlFor="sale-name">Tên đợt</Label>
              <Input
                id="sale-name"
                value={name}
                maxLength={SALE_NAME_MAX}
                disabled={ended}
                onChange={(event) => setName(event.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="sale-start">Bắt đầu (Giờ Việt Nam)</Label>
              <Input
                id="sale-start"
                type="datetime-local"
                value={startsAt}
                disabled={ended || running}
                onChange={(event) => setStartsAt(event.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="sale-end">Kết thúc (Giờ Việt Nam)</Label>
              <Input
                id="sale-end"
                type="datetime-local"
                value={endsAt}
                disabled={ended}
                onChange={(event) => setEndsAt(event.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="sale-search">Thêm sản phẩm</Label>
            <Input
              id="sale-search"
              type="search"
              placeholder="Tìm theo tên sản phẩm"
              value={search}
              disabled={ended || lines.length >= MAX_SALE_ITEMS}
              onChange={(event) => setSearch(event.target.value)}
            />
            {search.trim() && (
              <ul aria-label="Kết quả tìm" className="flex flex-col divide-y rounded-md border">
                {found.length === 0 && (
                  <li className="p-3 text-sm text-muted-foreground">
                    Không thấy sản phẩm nào.
                  </li>
                )}
                {found.map((product) => (
                  <li key={product.id}>
                    <button
                      type="button"
                      className="flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                      onClick={() => {
                        setLines((all) => [
                          ...all,
                          {
                            productId: product.id,
                            salePrice: "",
                            slots: "",
                            taken: 0,
                            saved: false,
                          },
                        ]);
                        setSearch("");
                      }}
                    >
                      <span className="[overflow-wrap:anywhere]">
                        {product.title}
                      </span>
                      <span className="shrink-0 text-muted-foreground">
                        {formatPrice(product.price)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {lines.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <caption className="sr-only">Sản phẩm trong đợt</caption>
                <thead>
                  <tr className="border-b text-left">
                    <th scope="col" className="py-2 pr-2 font-medium">Sản phẩm</th>
                    <th scope="col" className="px-2 font-medium">Giá gốc</th>
                    <th scope="col" className="px-2 font-medium">Giá sale</th>
                    <th scope="col" className="px-2 font-medium">% giảm</th>
                    <th scope="col" className="px-2 font-medium">Số suất</th>
                    <th scope="col" className="px-2 font-medium">Đã giữ</th>
                    <th scope="col" className="px-2 font-medium">Tồn kho</th>
                    <th scope="col" className="pl-2"><span className="sr-only">Bỏ</span></th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((line) => {
                    const product = byId.get(line.productId);
                    const listPrice = product?.price ?? 0;
                    const price = toNumber(line.salePrice);
                    const slots = toNumber(line.slots);
                    const title = product?.title ?? `Sản phẩm ${line.productId}`;
                    const here = problem?.productId === line.productId;
                    const overStock =
                      Number.isFinite(slots) &&
                      product?.stock != null &&
                      slots > product.stock;
                    return (
                      <tr key={line.productId} className="border-b align-top">
                        <th scope="row" className="py-2 pr-2 text-left font-medium">
                          <span className="[overflow-wrap:anywhere]">{title}</span>
                          {here && (
                            <span role="alert" className="mt-1 block text-xs font-semibold text-destructive">
                              {problem?.messages[0]}
                            </span>
                          )}
                        </th>
                        <td className="px-2 py-2 tabular-nums">{formatPrice(listPrice)}</td>
                        <td className="px-2 py-2">
                          <Input
                            aria-label={`Giá sale của ${title}`}
                            inputMode="numeric"
                            className="h-11 w-28"
                            value={line.salePrice}
                            disabled={ended || (running && line.saved)}
                            onChange={(event) =>
                              change(line.productId, { salePrice: event.target.value })
                            }
                          />
                        </td>
                        <td className="px-2 py-2 tabular-nums">
                          {Number.isFinite(price) && price > 0 && price < listPrice
                            ? `${percentOff(listPrice, price)}%`
                            : "—"}
                        </td>
                        <td className="px-2 py-2">
                          <Input
                            aria-label={`Số suất của ${title}`}
                            inputMode="numeric"
                            placeholder="Không giới hạn"
                            className="h-11 w-32"
                            value={line.slots}
                            disabled={ended}
                            onChange={(event) =>
                              change(line.productId, { slots: event.target.value })
                            }
                          />
                          {overStock && (
                            <span role="status" className="mt-1 block text-xs font-semibold text-warning">
                              Nhiều hơn tồn kho ({product?.stock}).
                            </span>
                          )}
                        </td>
                        <td className="px-2 py-2 tabular-nums">{line.taken}</td>
                        <td className="px-2 py-2 tabular-nums">
                          {product?.stock == null ? "Không đếm" : product.stock}
                        </td>
                        <td className="pl-2 py-2">
                          <Button
                            type="button"
                            variant="ghost"
                            className="h-11"
                            aria-label={`Bỏ ${title} khỏi đợt`}
                            disabled={ended || (running && line.saved)}
                            onClick={() =>
                              setLines((all) =>
                                all.filter((item) => item.productId !== line.productId)
                              )
                            }
                          >
                            Bỏ
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {problem && problem.productId === undefined && (
            <ul role="alert" className="text-sm font-medium text-destructive">
              {problem.messages.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap gap-2">
            <Button type="submit" className="h-11" disabled={busy || ended}>
              {busy ? "Đang lưu..." : "Lưu đợt"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={() => router.push("/dashboard/flash-sales")}
            >
              Về danh sách
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
