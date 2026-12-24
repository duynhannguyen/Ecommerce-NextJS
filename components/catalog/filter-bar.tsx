"use client";

import { SlidersHorizontal } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import {
  applyFilter,
  countFilters,
  findTag,
  parseCatalogParams,
  parsePriceInput,
  SORTS,
  toCatalogQuery,
  uniqueTags,
} from "@/lib/catalog-params";
import type { CatalogFilter, ProductCard } from "@/server/catalog/types";
import ProductGrid from "./product-grid";

type Filter = Omit<CatalogFilter, "categorySlug">;

const select =
  "h-11 max-w-full rounded-lg border border-input bg-background px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:text-sm";

/** The controls of the row on a wide screen and of the sheet on a small one. */
function FilterFields({
  filter,
  tags,
  show,
}: {
  filter: Filter;
  tags: string[];
  show: (next: Filter) => void;
}) {
  const [priceError, setPriceError] = useState(false);
  const change = (next: Filter) => {
    setPriceError(false);
    show(next);
  };

  const setPrices = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    let min = parsePriceInput(String(form.get("tu")));
    let max = parsePriceInput(String(form.get("den")));
    // The earlier filter stays.
    if (min === null || max === null) {
      setPriceError(true);
      return;
    }
    if (min !== undefined && max !== undefined && min > max) {
      [min, max] = [max, min];
    }
    change({ ...filter, min, max });
  };

  return (
    <>
      {tags.length > 0 && (
        <select
          aria-label="Nhãn"
          className={select}
          value={findTag(tags, filter.tag) ?? ""}
          onChange={(e) =>
            change({ ...filter, tag: e.target.value || undefined })
          }
        >
          <option value="">Mọi nhãn</option>
          {tags.map((tag) => (
            <option key={tag} value={tag}>
              {tag}
            </option>
          ))}
        </select>
      )}
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="h-5 w-5 accent-primary"
          checked={filter.inStock ?? false}
          onChange={(e) =>
            change({ ...filter, inStock: e.target.checked || undefined })
          }
        />
        Còn hàng
      </label>
      <form
        // New inputs when the URL changes, so that they show its values.
        key={`${filter.min}-${filter.max}`}
        onSubmit={setPrices}
        className="flex flex-wrap items-center gap-2"
      >
        <Input
          name="tu"
          inputMode="numeric"
          aria-label="Giá từ"
          placeholder="Giá từ"
          defaultValue={filter.min}
          aria-invalid={priceError}
          className="h-11 w-24 min-w-0 flex-1 lg:w-28 lg:flex-none"
        />
        <Input
          name="den"
          inputMode="numeric"
          aria-label="Giá đến"
          placeholder="Giá đến"
          defaultValue={filter.max}
          aria-invalid={priceError}
          className="h-11 w-24 min-w-0 flex-1 lg:w-28 lg:flex-none"
        />
        <Button type="submit" variant="secondary" className="h-11">
          Lọc giá
        </Button>
        {priceError && (
          <p role="alert" className="w-full text-sm text-destructive">
            Giá chỉ gồm chữ số, ví dụ 26.000.
          </p>
        )}
      </form>
      <select
        aria-label="Sắp xếp"
        className={`${select} lg:ml-auto`}
        value={filter.sort ?? "moi-nhat"}
        onChange={(e) => {
          const sort = SORTS.find(({ value }) => value === e.target.value);
          // "Newest" is the default, so the URL does not say it.
          change({
            ...filter,
            sort: sort?.value === "moi-nhat" ? undefined : sort?.value,
          });
        }}
      >
        {SORTS.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </>
  );
}

/** Filters the products of one category in the browser. The URL has the state. */
export default function FilterBar({ products }: { products: ProductCard[] }) {
  const filter = parseCatalogParams(Object.fromEntries(useSearchParams()));
  const tags = uniqueTags(products.flatMap((product) => product.tags));
  const found = applyFilter(products, filter);
  const active = countFilters(filter);
  // A new number gives new fields, without the error of the old price.
  const [resets, setResets] = useState(0);

  // Next.js reads the new URL. replaceState adds no history entry.
  const show = (next: Filter) => {
    const query = toCatalogQuery(next);
    window.history.replaceState(
      null,
      "",
      query ? `?${query}` : window.location.pathname,
    );
  };
  const clear = () => {
    setResets((count) => count + 1);
    show({});
  };
  const fields = (
    <FilterFields key={resets} filter={filter} tags={tags} show={show} />
  );

  return (
    <>
      <div
        role="group"
        aria-label="Bộ lọc"
        className="mb-6 hidden flex-wrap items-center gap-3 lg:flex"
      >
        {fields}
      </div>
      <div className="mb-6 lg:hidden">
        <Drawer>
          <DrawerTrigger asChild>
            <Button type="button" variant="outline" className="h-11 gap-2">
              <SlidersHorizontal aria-hidden="true" size={18} />
              {active > 0 ? `Bộ lọc (${active})` : "Bộ lọc"}
            </Button>
          </DrawerTrigger>
          <DrawerContent className="max-h-[85dvh]">
            <DrawerHeader className="text-left">
              <DrawerTitle className="font-display text-2xl font-bold">
                Bộ lọc
              </DrawerTitle>
              <DrawerDescription>
                {found.length} món đang hiện.
              </DrawerDescription>
            </DrawerHeader>
            <div className="flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain px-4 py-1">
              {fields}
            </div>
            <DrawerFooter className="flex-row gap-3">
              <Button
                type="button"
                variant="outline"
                className="h-11"
                onClick={clear}
              >
                Bỏ lọc
              </Button>
              <DrawerClose asChild>
                <Button type="button" className="h-11 flex-1">
                  Xem {found.length} món
                </Button>
              </DrawerClose>
            </DrawerFooter>
          </DrawerContent>
        </Drawer>
      </div>
      {found.length > 0 ? (
        <ProductGrid products={found} />
      ) : (
        <div className="flex flex-col items-center gap-4 py-16 text-muted-foreground">
          <p>Không có món nào hợp bộ lọc này</p>
          <Button type="button" variant="secondary" onClick={clear}>
            Bỏ lọc
          </Button>
        </div>
      )}
    </>
  );
}
