import { statSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import Home from "@/app/page";
import { cat, many } from "./helpers/town";

vi.mock("@/server/flash-sale/queries", () => ({
  listSales: async () => ({ running: [], upcoming: [], asOf: "" }),
}));
vi.mock("@/server", () => ({ pageDb: {} }));
vi.mock("@/server/banner/queries", () => ({ listLiveBanners: async () => [] }));
vi.mock("@/server/catalog/queries", () => ({
  listProducts: async () => many(3),
  listCategories: async () => [
    { ...cat("sach"), description: null, image: null, productCount: 3 },
  ],
}));

test("trang chủ có lối vào phố sau banner và trước các kệ", async () => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3000");
  const html = renderToStaticMarkup(await Home());
  const town = html.indexOf('href="/town"');
  expect(town).toBeGreaterThan(html.indexOf("Xem ngay"));
  expect(town).toBeLessThan(html.indexOf("Mới lên kệ"));
  expect(html).toContain("Dạo phố 3D");
  vi.unstubAllEnvs();
});

test("ảnh của thẻ nhẹ hơn 80 KB", () => {
  expect(statSync("public/town-card.webp").size).toBeLessThan(80 * 1024);
});
