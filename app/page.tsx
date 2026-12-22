import Algolia from "@/components/products/algolia";
import ProductTags from "@/components/products/product-tag";
import { Products } from "@/components/products/products";
import { pageDb } from "@/server";

export const revalidate = 60;

export default async function Home() {
  const data = await pageDb.query.productVariants.findMany({
    with: {
      variantsImages: true,
      variantsTags: true,
      product: true,
    },
    where: (variant, { eq }) => eq(variant.hidden, false),
    orderBy: (productVariants, { desc }) => [desc(productVariants.id)],
  });
  const variants = data.filter((variant) => !variant.product.hidden);
  return (
    <main>
      <Algolia />
      <ProductTags />
      <Products variants={variants} />
    </main>
  );
}
