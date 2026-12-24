import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { db } from "@/server";
import { heldByVariant } from "@/server/catalog/held";
import { requireAdmin } from "@/server/require-admin";
import placeholder from "@/public/placeholder_small.jpg";
import { DataTable } from "./data-table";
import { columns } from "./columns";
import { matchesStockFilter, parseStockFilter } from "@/lib/stock";
import { StockFilter } from "./stock-filter";

export const metadata: Metadata = { title: "Sản phẩm" };

const Products = async ({
  searchParams,
}: {
  searchParams: { filter?: string };
}) => {
  await requireAdmin();
  const filter = parseStockFilter(searchParams.filter);
  const products = await db.query.Product.findMany({
    with: {
      productVariants: {
        with: { variantsImages: true, variantsTags: true },
        // Without an order, Postgres moves a row that was just saved.
        orderBy: (variant, { asc }) => [asc(variant.id)],
      },
    },
    orderBy: (product, { desc }) => [desc(product.id)],
  });

  if (!products) throw new Error("No products found");
  const held = await heldByVariant(db);
  const dataTabel = products.map((product) => {
    if (product.productVariants.length === 0) {
      return {
        id: product.id,
        title: product.title,
        price: product.price,
        hidden: product.hidden,
        variants: [],
        image: placeholder.src,
      };
    }
    const image = product.productVariants[0]?.variantsImages[0]?.url;
    return {
      id: product.id,
      title: product.title,
      price: product.price,
      hidden: product.hidden,
      variants: product.productVariants.map((variant) => ({
        ...variant,
        held: held.get(variant.id) ?? 0,
      })),
      image,
    };
  });

  if (!dataTabel) throw new Error("No data found");
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <StockFilter current={filter} />
        <Link href="/dashboard/add-product" className={buttonVariants()}>
          Thêm sản phẩm
        </Link>
      </div>
      {/* The key starts a new filter on the first page. */}
      <DataTable
        key={filter}
        columns={columns}
        data={dataTabel.filter((row) => matchesStockFilter(row, filter))}
      />
    </div>
  );
};
export default Products;
