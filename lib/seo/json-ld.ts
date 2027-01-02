// schema.org data. Every value is the one that the page shows. A fact that the
// shop does not have gets no key.
import { activeOffer } from "@/lib/flash-sale";
import { excerpt } from "@/lib/plain-text";
import { SITE } from "@/lib/site";
import type { ProductDetail, VariantView } from "@/server/catalog/types";

const CONTEXT = "https://schema.org";

/** "Màu Hồng" and "Mực Xanh" name a color. */
const COLOR_LABEL = /^(màu|mực)\s+/i;

const colorOf = (label: string) => label.normalize("NFC").replace(COLOR_LABEL, "");

/** `now` decides if a flash sale price is the price of the product. */
export function productJsonLd(
  p: ProductDetail,
  siteUrl: string,
  now: Date = new Date(),
): object {
  const url = `${siteUrl}/product/${p.slug}`;
  const isBook = Boolean(p.author || p.publisher);
  const imagesOf = (variants: VariantView[]) => [
    ...new Set(variants.flatMap((v) => v.images.map((image) => image.url))),
  ];

  const common = {
    ...(p.descriptionText && {
      description: excerpt(p.descriptionText, 5000),
    }),
    ...(p.brand && { brand: { "@type": "Brand", name: p.brand } }),
    ...(p.category && { category: p.category.name }),
  };
  const book = {
    ...(p.author && { author: { "@type": "Person", name: p.author } }),
    ...(p.publisher && {
      publisher: { "@type": "Organization", name: p.publisher },
    }),
  };
  const rating = p.rating && {
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: p.rating.average,
      reviewCount: p.rating.count,
    },
  };
  const productType = isBook ? ["Product", "Book"] : "Product";
  const sale = activeOffer(p.offers ?? [], p.price, now);
  const offer = (variant: VariantView, offerUrl: string) => ({
    "@type": "Offer",
    url: offerUrl,
    price: sale ? sale.salePrice : p.price,
    priceCurrency: "VND",
    ...(sale && {
      priceValidUntil: sale.endsAt,
      priceSpecification: {
        "@type": "UnitPriceSpecification",
        priceType: `${CONTEXT}/StrikethroughPrice`,
        price: p.price,
        priceCurrency: "VND",
      },
    }),
    availability:
      variant.stock !== null && variant.stock <= 0
        ? `${CONTEXT}/OutOfStock`
        : `${CONTEXT}/InStock`,
    itemCondition: `${CONTEXT}/NewCondition`,
    seller: { "@type": "Organization", name: SITE.name, url: siteUrl },
  });

  if (p.variants.length === 1) {
    const [only] = p.variants;
    return {
      "@context": CONTEXT,
      "@type": productType,
      name: p.title,
      url,
      image: imagesOf(p.variants),
      sku: `GT-${only.id}`,
      // A GTIN names one item, so it cannot stand for several variants.
      ...(p.gtin && { gtin: p.gtin }),
      ...common,
      ...book,
      ...rating,
      offers: offer(only, url),
    };
  }

  const byColor = p.variants.every((v) =>
    COLOR_LABEL.test(v.label.normalize("NFC")),
  );
  return {
    "@context": CONTEXT,
    "@type": "ProductGroup",
    name: p.title,
    url,
    productGroupID: String(p.id),
    ...(byColor && { variesBy: `${CONTEXT}/color` }),
    image: imagesOf(p.variants),
    ...common,
    ...rating,
    hasVariant: p.variants.map((variant) => ({
      "@type": productType,
      name: `${p.title}, ${variant.label}`,
      // A variant without a picture shows the pictures of another one.
      image: imagesOf(variant.images.length ? [variant] : p.variants),
      sku: `GT-${variant.id}`,
      ...(byColor && { color: colorOf(variant.label) }),
      ...common,
      ...book,
      offers: offer(variant, `${url}?variant=${variant.id}`),
    })),
  };
}

export function breadcrumbJsonLd(
  items: { name: string; path: string }[],
  siteUrl: string,
): object {
  return {
    "@context": CONTEXT,
    "@type": "BreadcrumbList",
    itemListElement: items.map(({ name, path }, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name,
      item: `${siteUrl}${path}`,
    })),
  };
}

/** For the home page: the shop and its search. */
export function siteJsonLd(siteUrl: string): object[] {
  const url = `${siteUrl}/`;
  return [
    {
      "@context": CONTEXT,
      "@type": "OnlineStore",
      name: SITE.name,
      alternateName: SITE.shortName,
      description: SITE.description,
      url,
      logo: `${siteUrl}/icon.svg`,
    },
    {
      "@context": CONTEXT,
      "@type": "WebSite",
      name: SITE.name,
      url,
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: `${siteUrl}/search?q={search_term_string}`,
        },
        "query-input": "required name=search_term_string",
      },
    },
  ];
}

/** JSON that cannot close its <script> element or start a new one. */
export function serializeJsonLd(data: object): string {
  return JSON.stringify(data).replace(
    /[<>&\u2028\u2029]/g,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
}
