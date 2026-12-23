import DiscountCodeForm from "@/components/coupon/discount-code-form";
import { db } from "@/server";
import { requireAdmin } from "@/server/admin-action";
export default async function Page() {
  await requireAdmin();
  const products = await db.query.Product.findMany({
    columns: {
      title: true,
      id: true,
    },
    orderBy: (product, { desc }) => [desc(product.id)],
  });
  return <DiscountCodeForm products={products} />;
}
