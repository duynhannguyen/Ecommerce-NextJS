import { parseId } from "@/lib/parse-id";
import { SITE } from "@/lib/site";
import { db } from "@/server";
import { findSlugByVariant } from "@/server/catalog/queries";

// The old address of a variant. A route handler, not a page: with
// app/loading.tsx a page answers 200 for a redirect and for a 404.
export const dynamic = "force-dynamic";

const NOT_FOUND_HTML = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Không tìm thấy | ${SITE.shortName}</title>
</head>
<body style="font-family: system-ui, sans-serif; text-align: center; padding: 4rem 1rem">
<h1>Không tìm thấy sản phẩm này</h1>
<p>Có thể món này không còn bán nữa.</p>
<p><a href="/">Về trang chủ</a></p>
</body>
</html>`;

export async function GET(
  _request: Request,
  { params }: { params: { slug: string } },
) {
  const id = parseId(params.slug);
  const product = id === null ? null : await findSlugByVariant(db, id);
  if (!product) {
    return new Response(NOT_FOUND_HTML, {
      status: 404,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
  return new Response(null, {
    status: 308,
    headers: { location: `/san-pham/${product.slug}?phan-loai=${id}` },
  });
}
