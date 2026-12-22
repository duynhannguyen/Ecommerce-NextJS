"use client";

import { ColumnDef, Row } from "@tanstack/react-table";
import { Eye, EyeOff, MoreHorizontal, PlusCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import Image from "next/image";
import { GENERIC_ERROR } from "@/lib/generic-error";
import { deleteProduct } from "@/server/actions/delete-product";
import { setHidden } from "@/server/actions/set-hidden";
import { toast } from "sonner";
import Link from "next/link";
import { ProductVariantsImagesTags } from "@/lib/infer-type";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { ProductVariant } from "./product-variants";
import { formatPrice } from "@/lib/format-price";
import { StockCell } from "./stock-cell";

type ProductColumn = {
  title: string;
  price: number;
  image: string;
  variants: ProductVariantsImagesTags[];
  hidden: boolean;
  id: number;
};

type ActionResult = {
  data?: { success?: string; error?: string };
  serverError?: string;
};

// Calls the action directly: it can remove the row, and the callbacks of
// useAction would then not run, so the loading message would stay.
const runWithToast = async (
  loading: string,
  action: () => Promise<ActionResult | undefined>
) => {
  const id = toast.loading(loading);
  try {
    const result = await action();
    if (result?.data?.success) {
      toast.success(result.data.success, { id });
      return;
    }
    toast.error(
      result?.data?.error ?? result?.serverError ?? GENERIC_ERROR,
      { id }
    );
  } catch {
    toast.error(GENERIC_ERROR, { id });
  }
};

const toggleHidden = (
  kind: "product" | "variant",
  id: number,
  hidden: boolean
) =>
  runWithToast("Đang lưu...", () => setHidden({ kind, id, hidden }));

const VariantRow = ({ variant }: { variant: ProductVariantsImagesTags }) => {
  const name = variant.productType;
  const label = `${variant.hidden ? "Hiện" : "Ẩn"} phân loại ${name}`;
  return (
    <li className="flex items-center gap-2">
      <ProductVariant
        editMode={true}
        productId={variant.productId}
        variant={variant}
      >
        <button
          type="button"
          aria-label={`Sửa phân loại ${name}`}
          className="flex min-w-32 items-center gap-2 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span
            aria-hidden="true"
            className="h-5 w-5 shrink-0 rounded-full border"
            style={{ background: variant.color }}
          />
          <span className={cn(variant.hidden && "text-muted-foreground")}>
            {name}
          </span>
        </button>
      </ProductVariant>
      <StockCell variantId={variant.id} name={name} stock={variant.stock} />
      <Button
        type="button"
        variant="ghost"
        className="h-8 w-8 shrink-0 p-0"
        aria-label={label}
        title={label}
        onClick={() => toggleHidden("variant", variant.id, !variant.hidden)}
      >
        {variant.hidden ? (
          <EyeOff aria-hidden="true" className="h-4 w-4" />
        ) : (
          <Eye aria-hidden="true" className="h-4 w-4" />
        )}
      </Button>
      {variant.hidden && <Badge variant="outline">Đang ẩn</Badge>}
    </li>
  );
};

const ActionCell = ({ row }: { row: Row<ProductColumn> }) => {
  const product = row.original;
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="h-8 w-8 p-0"
          aria-label={`Thao tác cho sản phẩm ${product.title}`}
        >
          <MoreHorizontal aria-hidden="true" className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          asChild
          className=" dark:focus:bg-primary focus:bg-primary/50 cursor-pointer"
        >
          <Link href={`/dashboard/add-product?id=${product.id}`}>
            Sửa sản phẩm
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          className=" dark:focus:bg-primary focus:bg-primary/50 cursor-pointer"
          onClick={() => toggleHidden("product", product.id, !product.hidden)}
        >
          {product.hidden ? "Hiện sản phẩm" : "Ẩn sản phẩm"}
        </DropdownMenuItem>
        <DropdownMenuItem
          className=" dark:focus:bg-destructive focus:bg-destructive/50 cursor-pointer "
          onClick={() =>
            runWithToast("Đang xóa sản phẩm...", () =>
              deleteProduct({ id: product.id })
            )
          }
        >
          Xóa sản phẩm
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export const columns: ColumnDef<ProductColumn>[] = [
  {
    accessorKey: "id",
    header: "Mã",
  },
  {
    accessorKey: "title",
    header: "Tên sản phẩm",
    cell: ({ row }) => (
      <div className="flex flex-col items-start gap-1">
        <span>{row.original.title}</span>
        {row.original.hidden && <Badge variant="outline">Đang ẩn</Badge>}
      </div>
    ),
  },
  {
    accessorKey: "variants",
    header: "Phân loại",
    cell: ({ row }) => (
      <ul className="flex flex-col gap-2">
        {row.original.variants.map((variant) => (
          <VariantRow key={variant.id} variant={variant} />
        ))}
        <li>
          <ProductVariant editMode={false} productId={row.original.id}>
            <Button type="button" variant="ghost" className="h-8 gap-2 px-0">
              <PlusCircle aria-hidden="true" className="h-5 w-5" />
              Thêm phân loại
            </Button>
          </ProductVariant>
        </li>
      </ul>
    ),
  },
  {
    accessorKey: "price",
    header: "Giá",
    cell: ({ row }) => {
      const prices = parseInt(row.getValue("price"));

      return <div className=" font-medium text-xs">{formatPrice(prices)}</div>;
    },
  },
  {
    accessorKey: "image",
    header: "Ảnh",
    cell: ({ row }) => {
      const cellImage = row.getValue("image") as string;
      const cellTitle = row.getValue("title") as string;

      return (
        <div className="rounded-md">
          <Image src={cellImage} alt={cellTitle} width={50} height={50} />
        </div>
      );
    },
  },
  {
    id: "actions",

    header: "Thao tác",
    cell: ActionCell,
  },
];
