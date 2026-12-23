"use client";

import { useSearchParams } from "next/navigation";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  applyFilter,
  parseCatalogParams,
  SORTS,
  toCatalogQuery,
  uniqueTags,
} from "@/lib/catalog-params";
import type { CatalogFilter, ProductCard } from "@/server/catalog/types";
import ProductGrid from "./product-grid";

type Filter = Omit<CatalogFilter, "categorySlug">;

const select =
  "h-10 max-w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Filters the products of one category in the browser. The URL has the state. */
export default function FilterBar({ products }: { products: ProductCard[] }) {
  const filter = parseCatalogParams(Object.fromEntries(useSearchParams()));
  const tags = uniqueTags(products.flatMap((product) => product.tags));
  const found = applyFilter(products, filter);

  // Next.js reads the new URL. replaceState adds no history entry.
  const show = (next: Filter) => {
    const query = toCatalogQuery(next);
    window.history.replaceState(
      null,
      "",
      query ? `?${query}` : window.location.pathname,
    );
  };

  const setPrices = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const { min, max } = parseCatalogParams({
      tu: String(form.get("tu")),
      den: String(form.get("den")),
    });
    show({ ...filter, min, max });
  };

  return (
    <>
      <div
        role="group"
        aria-label="Bộ lọc"
        className="mb-6 flex flex-wrap items-center gap-3"
      >
        {tags.length > 0 && (
          <select
            aria-label="Nhãn"
            className={select}
            value={filter.tag ?? ""}
            onChange={(e) =>
              show({ ...filter, tag: e.target.value || undefined })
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
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="h-4 w-4 accent-primary"
            checked={filter.inStock ?? false}
            onChange={(e) =>
              show({ ...filter, inStock: e.target.checked || undefined })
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
            className="w-28"
          />
          <Input
            name="den"
            inputMode="numeric"
            aria-label="Giá đến"
            placeholder="Giá đến"
            defaultValue={filter.max}
            className="w-28"
          />
          <Button type="submit" variant="secondary">
            Lọc giá
          </Button>
        </form>
        <select
          aria-label="Sắp xếp"
          className={select}
          value={filter.sort ?? "moi-nhat"}
          onChange={(e) => {
            const sort = SORTS.find(({ value }) => value === e.target.value);
            // "Newest" is the default, so the URL does not say it.
            show({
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
      </div>
      {found.length > 0 ? (
        <ProductGrid products={found} />
      ) : (
        <div className="flex flex-col items-center gap-4 py-16 text-muted-foreground">
          <p>Không có món nào hợp bộ lọc này</p>
          <Button type="button" variant="secondary" onClick={() => show({})}>
            Bỏ lọc
          </Button>
        </div>
      )}
    </>
  );
}
