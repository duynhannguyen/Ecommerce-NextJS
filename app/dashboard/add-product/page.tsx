import type { Metadata } from "next";
import { asc } from "drizzle-orm";
import { db } from "@/server";
import { requireAdmin } from "@/server/require-admin";
import { category } from "@/server/schema";
import ProductForm from "./product-form";

export const metadata: Metadata = { title: "Thêm hoặc sửa sản phẩm" };

const AddProduct = async ({
  searchParams,
}: {
  searchParams: { id?: string };
}) => {
  await requireAdmin();
  const categories = await db
    .select({ id: category.id, name: category.name })
    .from(category)
    .orderBy(asc(category.order), asc(category.id));

  // Another product starts with an empty form.
  return (
    <ProductForm key={searchParams.id ?? "new"} categories={categories} />
  );
};

export default AddProduct;
