import type { Metadata } from "next";
import { asc, count, eq } from "drizzle-orm";
import { db } from "@/server";
import { requireAdmin } from "@/server/require-admin";
import { Product, category } from "@/server/schema";
import CategoryList from "./category-list";

export const metadata: Metadata = { title: "Danh mục" };

const Categories = async () => {
  await requireAdmin();
  const categories = await db
    .select({
      id: category.id,
      name: category.name,
      slug: category.slug,
      description: category.description,
      color: category.color,
      image: category.image,
      products: count(Product.id),
    })
    .from(category)
    .leftJoin(Product, eq(Product.categoryId, category.id))
    .groupBy(category.id)
    .orderBy(asc(category.order), asc(category.id));

  return <CategoryList categories={categories} />;
};

export default Categories;
