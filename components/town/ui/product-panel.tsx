"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import BuyBox from "@/components/product/buy-box";
import Price from "@/components/product/price";
import VariantPicker from "@/components/product/variant-picker";
import { pictureOf } from "@/lib/picture-of";
import { stockView } from "@/lib/stock";
import type { ProductCard } from "@/server/catalog/types";
import { QUEST_CRANES } from "@/lib/town/cranes";
import { Button } from "@/components/ui/button";
import { foundIt, useMe } from "../me";
import { PRODUCT_PICTURE } from "../pictures";
import { useTown } from "../store";
import TownDialog from "./town-dialog";

const NO_COUPONS: never[] = [];

/** What the visitor took from the shelf. It buys like the product page. */
export default function ProductPanel({
  product,
  wanted = false,
}: {
  product: ProductCard;
  /** The neighbour looks for this product, and the visitor knows it. */
  wanted?: boolean;
}) {
  const open = useTown((state) => state.open);
  const busy = useMe((state) => state.busy);
  const { variants, title, price, slug } = product;
  const [chosen, setChosen] = useState(
    () =>
      variants.find(({ stock }) => stockView(stock).level !== "out")?.id ??
      variants[0].id,
  );
  const selected = variants.find(({ id }) => id === chosen) ?? variants[0];
  const picture = selected.images[0]?.url ?? pictureOf(product);

  return (
    <TownDialog
      title={title}
      description={product.category?.name ?? "Tiệm tạp hóa"}
      onClose={() => open(null)}
    >
      {wanted && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-tile bg-secondary p-3">
          <p className="text-sm font-semibold">Thỏ Bông đang tìm món này.</p>
          <Button
            type="button"
            variant="sun"
            disabled={busy}
            onClick={async () => {
              if (await foundIt(slug)) open(null);
            }}
          >
            Đây rồi! +{QUEST_CRANES} hạc
          </Button>
        </div>
      )}
      <div className="flex gap-4">
        {picture && (
          <Image
            src={picture}
            alt={`${title}, ${selected.label}`}
            {...PRODUCT_PICTURE}
            // The visitor asked for this one: before all other pictures.
            priority
            className="h-[140px] w-28 shrink-0 rounded-cover bg-white object-contain"
          />
        )}
        <div className="min-w-0 space-y-2">
          <Price value={price} size="lg" />
          <Link
            href={`/product/${slug}?variant=${selected.id}`}
            className="inline-flex min-h-11 items-center rounded-sm underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Xem chi tiết
          </Link>
        </div>
      </div>
      {variants.length > 1 && (
        <VariantPicker
          variants={variants}
          selected={selected}
          onSelect={setChosen}
        />
      )}
      <BuyBox
        variantId={selected.id}
        variantIds={variants.map(({ id }) => id)}
        initialStock={selected.stock}
        name={title}
        price={price}
        coupons={NO_COUPONS}
        sticky={false}
      />
    </TownDialog>
  );
}
