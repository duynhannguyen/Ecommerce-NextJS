// What the storefront pages show. All of it can go to a client component.
import type { CATEGORY_COLORS } from "@/lib/category-colors";
import type { SaleOffer } from "@/lib/flash-sale";

export type CategoryColor = (typeof CATEGORY_COLORS)[number];

export type CategoryRef = {
  id: number;
  name: string;
  slug: string;
  color: CategoryColor;
};

export type CategoryView = CategoryRef & {
  description: string | null;
  image: string | null;
  productCount: number;
};

export type ReviewView = {
  id: number;
  name: string;
  image: string | null;
  rating: number;
  comment: string;
  createdAt: string;
};

export type VariantView = {
  id: number;
  label: string;
  color: string;
  stock: number | null;
  images: { url: string; alt: string }[];
};

export type ProductCard = {
  id: number;
  slug: string;
  title: string;
  price: number;
  category: CategoryRef | null;
  /** On a card, each variant has only its first image. */
  variants: VariantView[];
  /** The tags of all visible variants, each one once. */
  tags: string[];
  createdAt: string;
  /**
   * The flash sales of the product that are on or not over yet, as of `asOf`.
   * The page is cached, so the browser decides with the time of the server
   * which one is on now.
   */
  offers?: SaleOffer[];
  /** The time of the read that made `offers`. */
  asOf?: string;
};

export type ProductDetail = ProductCard & {
  descriptionHtml: string;
  descriptionText: string;
  author: string | null;
  publisher: string | null;
  brand: string | null;
  gtin: string | null;
  reviews: ReviewView[];
  rating: { average: number; count: number } | null;
  coupons: { code: string; label: string; expiresAt: string | null }[];
  updatedAt: string;
};

export type CatalogFilter = {
  categorySlug?: string;
  tag?: string;
  inStock?: boolean;
  min?: number;
  max?: number;
  sort?: "newest" | "price-asc" | "price-desc";
};
