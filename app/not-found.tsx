import Link from "next/link";
import CategoryLinks from "@/components/catalog/category-links";
import { pageDb } from "@/server";
import { listCategoryLinks } from "@/server/catalog/queries";
import { errorKind } from "@/server/orders/log-failure";

// Next.js renders this with every page, so it reads with pageDb and a database
// error must not break the page around it.
export default async function NotFound() {
  const categories = await listCategoryLinks(pageDb).catch((error) => {
    // Only the kind: a message could hold the connection string.
    console.error("Could not read the categories", errorKind(error));
    return [];
  });
  return (
    <main className="flex min-h-56 flex-col items-center justify-center gap-4 py-12 text-center">
      <h1 className="text-xl font-semibold">Không tìm thấy trang này</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        Địa chỉ có thể sai, hoặc món này không còn bán nữa.
      </p>
      <Link href="/" className="font-medium underline">
        Về trang chủ
      </Link>
      <CategoryLinks categories={categories} />
    </main>
  );
}
