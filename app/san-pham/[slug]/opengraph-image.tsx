import { notFound } from "next/navigation";
import { formatPrice } from "@/lib/format-price";
import { excerpt } from "@/lib/plain-text";
import { fetchPicture } from "@/lib/seo/picture";
import {
  BRAND,
  SHARE_SIZE,
  shareImage,
  TILE_COLORS,
} from "@/lib/seo/share-image";
import { SITE } from "@/lib/site";
import { db } from "@/server";
import { getProductBySlug } from "@/server/catalog/queries";

export const alt = `Ảnh, tên và giá của một món ở ${SITE.name}`;
export const size = SHARE_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: { slug: string } }) {
  const product = await getProductBySlug(db, params.slug);
  if (!product) notFound();
  const first = product.variants.find((v) => v.images.length > 0)?.images[0];
  const picture = first ? await fetchPicture(first.url, 440, 540) : null;
  const title = excerpt(product.title.normalize("NFC"), 90);

  return shareImage(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          boxSizing: "border-box",
          display: "flex",
          alignItems: "center",
          padding: 45,
          background: TILE_COLORS[product.category?.color ?? "sky"],
          color: BRAND.ink,
          fontFamily: "Be Vietnam Pro",
        }}
      >
        {picture && (
          <div
            style={{
              width: 470,
              height: 540,
              marginRight: 50,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={picture.src}
              width={picture.width}
              height={picture.height}
              alt=""
              style={{ borderRadius: 12 }}
            />
          </div>
        )}
        <div
          style={{
            // An explicit width: satori lets a long title grow past a flex box.
            width: picture ? 590 : 1110,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
          }}
        >
          <div style={{ fontSize: 30, fontWeight: 700, color: BRAND.blue }}>
            {SITE.name}
          </div>
          <div
            style={{
              marginTop: 24,
              fontSize: title.length > 45 ? 44 : 56,
              fontWeight: 700,
              lineHeight: 1.3,
              wordBreak: "break-word",
            }}
          >
            {title}
          </div>
          <div style={{ marginTop: 32, fontSize: 48 }}>
            {formatPrice(product.price)}
          </div>
        </div>
      </div>
    ),
  );
}
