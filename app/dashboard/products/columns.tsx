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
import { runWithToast } from "@/lib/run-with-toast";
import { deleteProduct } from "@/server/actions/delete-product";
import { setHidden } from "@/server/actions/set-hidden";
import Link from "next/link";
import { ProductVariantsImagesTags } from "@/lib/infer-type";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { ProductVariant } from "./product-variants";
import { formatPrice } from "@/lib/format-price";
import { StockCell } from "./stock-cell";

type VariantWithHeld = ProductVariantsImagesTags & { held: number };

type ProductColumn = {
  title: string;
  price: number;
  image: string;
  variants: VariantWithHeld[];
  hidden: boolean;
  id: number;
};

const toggleHidden = (
  kind: "product" | "variant",
  id: number,
  hidden: boolean,
) => runWithToast("Đang lưu...", () => setHidden({ kind, id, hidden }));

const VariantRow = ({ variant }: { variant: VariantWithHeld }) => {
  const name = variant.productType;
  const label = `${variant.hidden ? "Hiện" : "Ẩn"} phân loại ${name}`;
  return (
    // Fixed columns on the right, so that the inputs line up in every row.
    <li className="grid grid-cols-[minmax(12rem,1fr)_8rem_2rem] items-center gap-x-2 max-sm:grid-cols-[minmax(8rem,1fr)_8rem_2.75rem]">
      <ProductVariant
        editMode={true}
        productId={variant.productId}
        variant={variant}
      >
        <button
          type="button"
          aria-label={`Sửa phân loại ${name}`}
          className="flex items-center gap-2 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span
            aria-hidden="true"
            className="h-5 w-5 shrink-0 rounded-full border"
            style={{ background: variant.color }}
          />
          <span className={cn(variant.hidden && "text-muted-foreground")}>
            {name}
          </span>
          {variant.hidden && <Badge variant="outline">Đang ẩn</Badge>}
        </button>
      </ProductVariant>
      <StockCell variantId={variant.id} name={name} stock={variant.stock} />
      <Button
        type="button"
        variant="ghost"
        className="h-8 w-8 shrink-0 p-0 max-sm:h-11 max-sm:w-11"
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
      {variant.held > 0 && (
        // Under the input: beside it, it would push this row out of line.
        <span className="col-start-2 text-xs text-muted-foreground">
          Đang giữ {variant.held}
        </span>
      )}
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
          className="h-8 w-8 p-0 max-sm:h-11 max-sm:w-11"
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
              deleteProduct({ id: product.id }),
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
      <div className="flex min-w-40 flex-col items-start gap-1">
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

      return (
        <div className="whitespace-nowrap text-xs font-medium">
          {formatPrice(prices)}
        </div>
      );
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
