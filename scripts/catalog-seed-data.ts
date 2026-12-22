// The first categories and the facts that the shop's own tags state.
// Nothing here is guessed: an unknown value stays empty.

export const CATEGORIES: {
  name: string;
  slug: string;
  color: "butter" | "pink" | "mint" | "sky" | "yellow";
  description: string;
  productIds: number[];
}[] = [
  {
    name: "Sách",
    slug: "sach",
    color: "yellow",
    description: "Sách kỹ năng sống và tâm lý.",
    productIds: [25, 26, 27, 34, 35, 36],
  },
  {
    name: "Sổ tay",
    slug: "so-tay",
    color: "pink",
    description: "Sổ lò xo kẻ ngang và không kẻ.",
    productIds: [30, 31],
  },
  {
    name: "Bút viết",
    slug: "but-viet",
    color: "mint",
    description: "Bút máy, ống mực và bút chì gỗ.",
    productIds: [28, 29, 33],
  },
  {
    name: "Dụng cụ học tập",
    slug: "dung-cu-hoc-tap",
    color: "sky",
    description: "Kéo học sinh cho việc học và làm thủ công.",
    productIds: [32],
  },
];

export const PRODUCT_FACTS: Record<
  number,
  { author?: string; publisher?: string; brand?: string }
> = {
  25: { author: "Vãn Tình" },
  26: { author: "Roxie Nafousi" },
  28: { brand: "Thiên Long" },
  29: { brand: "Thiên Long" },
  30: { brand: "Foldermate" },
  31: { brand: "WanLongDa" },
  32: { brand: "Deli" },
  33: { brand: "Maped" },
  34: { author: "Rosie Nguyễn", publisher: "NXB Hội Nhà Văn" },
  35: { author: "Sasaki Fumio", publisher: "NXB Lao Động" },
  36: { author: "John Gray", publisher: "Hồng Đức" },
};

/** Printed for the shop owner, who decides. */
export const PRODUCT_WARNINGS: Record<number, string> = {
  27: 'tác giả để trống: tag ghi "Trương Văn Thành" nhưng ảnh bìa có tên khác.',
};

/** A label that the rule gets wrong, by variant id. Empty: none does today. */
export const LABEL_OVERRIDES: Record<number, string> = {};

const clean = (text: string) => text.normalize("NFC").replace(/\s+/g, " ").trim();

/**
 * The part of a variant name that the product title does not already say.
 * Without such a part, the whole name.
 */
export function suggestLabel(productTitle: string, productType: string): string {
  const type = clean(productType);
  const title = clean(productTitle);
  const next = type.charAt(title.length);
  const startsWithTitle =
    type.toLowerCase().startsWith(title.toLowerCase()) &&
    ["", " ", "-", "("].includes(next);

  const rest = startsWithTitle
    ? type
        .slice(title.length)
        .replace(/^[\s-]+/, "")
        // A maker's article number says nothing to a customer.
        .replace(/^\d{4,} /, "")
        .replace(/^\(([^()]*)\)$/, "$1")
    : type.slice(type.lastIndexOf(" - ") + 1).replace(/^- /, "");

  return rest.trim() || type;
}
