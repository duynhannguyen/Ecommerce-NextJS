import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/site";
import { pageDb } from "@/server";
import { listSitemapPages } from "@/server/catalog/queries";

export const revalidate = 60;

// No catch: a database error must fail the build, not publish an empty list.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const pages = await listSitemapPages(pageDb);
  return pages.map(({ path, updatedAt }) => ({
    url: `${siteUrl}${path}`,
    lastModified: updatedAt,
  }));
}
