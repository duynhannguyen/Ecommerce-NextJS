import type { Metadata } from "next";
import TownLoader from "@/components/town/town-loader";
import { readBanners } from "@/lib/home";
import { assignShops } from "@/lib/town/shops";
import { pageDb } from "@/server";
import { listCategories, listProducts } from "@/server/catalog/queries";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Phố Gấp Trang",
  description:
    "Dạo phố 3D bằng giấy gấp, vào tiệm chọn sách, sổ tay và bút.",
  alternates: { canonical: "/town" },
};

const NEWEST = 8;

export default async function Page() {
  const [products, categories, banners] = await Promise.all([
    listProducts(pageDb),
    listCategories(pageDb),
    readBanners(pageDb, new Date()),
  ]);
  return (
    <TownLoader
      shops={assignShops(categories, products)}
      newest={products.slice(0, NEWEST)}
      banners={banners}
    />
  );
}
