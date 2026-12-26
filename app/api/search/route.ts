import { type NextRequest } from "next/server";
import { db } from "@/server";
import { searchProducts } from "@/server/catalog/search";
import { errorKind } from "@/server/orders/log-failure";

export const runtime = "nodejs";
// `db` reads must stay fresh. Only the header below lets a CDN keep an answer.
export const dynamic = "force-dynamic";

const SUGGESTIONS = 6;

export async function GET(req: NextRequest) {
  const query = req.nextUrl.searchParams.get("q") ?? "";
  try {
    const products = await searchProducts(db, query, SUGGESTIONS);
    const items = products.map((product) => ({
      slug: product.slug,
      title: product.title,
      price: product.price,
      image: product.variants.find((v) => v.images.length > 0)!.images[0].url,
    }));
    return Response.json(
      { items },
      { headers: { "Cache-Control": "public, s-maxage=60" } },
    );
  } catch (error) {
    // Only the kind: a message could hold the connection string.
    console.error("Could not search", errorKind(error));
    return Response.json(
      { error: "Chưa tìm được. Bạn thử lại nhé." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
