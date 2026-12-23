// What the storefront pages show. All of it can go to a client component.

export type CategoryColor = "butter" | "pink" | "mint" | "sky" | "yellow";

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
  createdAt: string;
};

export type ProductDetail = ProductCard & {
  descriptionHtml: string;
  descriptionText: string;
  author: string | null;
  publisher: string | null;
  brand: string | null;
  gtin: string | null;
  tags: string[];
  reviews: ReviewView[];
  rating: { average: number; count: number } | null;
  coupons: { code: string; label: string }[];
  updatedAt: string;
};

export type CatalogFilter = {
  categorySlug?: string;
  tag?: string;
  inStock?: boolean;
  min?: number;
  max?: number;
  sort?: "moi-nhat" | "gia-tang" | "gia-giam";
};
