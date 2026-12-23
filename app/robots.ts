import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/site";

// One rule for every crawler, AI crawlers too.
export default function robots(): MetadataRoute.Robots {
  if (process.env.VERCEL_ENV === "preview") {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/dashboard", "/auth", "/api/", "/thanh-toan"],
    },
    sitemap: `${getSiteUrl()}/sitemap.xml`,
  };
}
