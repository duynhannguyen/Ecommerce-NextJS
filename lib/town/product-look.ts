import { TOWN_COLORS } from "./colors";

export const PRODUCT_KINDS = [
  "book",
  "exercise-book",
  "spiral-notebook",
  "leather-notebook",
  "binder",
  "planner",
  "ballpoint",
  "gel-pen",
  "fountain-pen",
  "highlighter",
  "marker",
  "felt-pens",
  "pencil",
  "mechanical-pencil",
  "leads",
  "ink",
  "crayons",
  "color-pencils",
  "scissors",
  "calculator",
  "ruler",
  "sharpener",
  "compass",
  "glue",
  "tape",
  "eraser",
  "correction-tape",
  "sticky-notes",
  "craft-paper",
  "sketch-pad",
  "clay",
  "paint-pots",
  "paint-pan",
  "paint-tube",
  "brush",
  "canvas",
  "stapler",
  "clips",
  "backpack",
  "pencil-case",
  "bottle",
  "mug",
  "teddy",
  "card",
  "parcel",
] as const;
export type ProductKind = (typeof PRODUCT_KINDS)[number];
export type Motif = "cat" | "bear" | "capybara" | "panda";

const COVERS: ProductKind[] = [
  "book",
  "exercise-book",
  "spiral-notebook",
  "leather-notebook",
  "binder",
];
/** A book or a notebook. It stands on a bookshelf. */
export const isCover = (kind: ProductKind) => COVERS.includes(kind);

/** How a product looks as a paper model. */
export type ProductLook = {
  kind: ProductKind;
  motif: Motif | null;
  /** From its variants. Always one at least. */
  colors: string[];
};

/**
 * Words of a name, and the model that they mean. The first row that fits wins,
 * so "gọt bút chì" comes before "bút chì".
 */
const WORDS: [ProductKind, string[]][] = [
  // Things for a pen that also have the name of the pen.
  ["pencil-case", ["hộp bút", "túi bút", "bóp viết", "túi đựng bút"]],
  ["sharpener", ["gọt", "chuốt"]],
  ["leads", ["ruột chì", "ngòi chì"]],
  ["ink", ["ống mực", "lọ mực", "bình mực", "mực bút máy"]],
  ["correction-tape", ["xóa kéo", "bút xóa", "băng xóa"]],
  ["crayons", ["bút sáp", "sáp màu", "sáp dầu"]],

  ["fountain-pen", ["bút máy"]],
  ["mechanical-pencil", ["bút chì kim", "bút chì bấm"]],
  ["highlighter", ["dạ quang", "bút nhớ", "bút đánh dấu"]],
  ["marker", ["bút lông bảng", "bút lông dầu", "bút dạ bảng"]],
  ["color-pencils", ["chì màu"]],
  ["felt-pens", ["bút lông", "bút màu", "bút dạ"]],
  ["pencil", ["bút chì"]],
  ["gel-pen", ["bút gel", "bút nước", "bút lăn"]],
  ["ballpoint", ["bút bi", "bút"]],

  ["planner", ["sổ kế hoạch", "để bàn", "lịch"]],
  ["binder", ["còng", "bìa hồ sơ"]],
  ["leather-notebook", ["bìa da"]],
  ["spiral-notebook", ["lò xo"]],
  ["exercise-book", ["vở", "sổ", "tập"]],

  ["stapler", ["bấm kim", "dập ghim"]],
  ["clips", ["kẹp bướm", "kẹp giấy", "ghim"]],
  ["scissors", ["kéo"]],
  ["calculator", ["máy tính"]],
  ["ruler", ["thước", "ê ke"]],
  ["compass", ["compa"]],
  ["tape", ["băng keo", "băng dính", "washi"]],
  ["glue", ["hồ khô", "hồ nước", "hồ dán", "keo"]],
  ["eraser", ["gôm", "tẩy"]],
  ["sticky-notes", ["giấy note", "giấy nhớ", "sticky"]],
  ["craft-paper", ["giấy thủ công", "giấy màu", "giấy origami"]],
  ["sketch-pad", ["giấy vẽ", "tập vẽ"]],
  ["clay", ["đất nặn", "đất sét"]],
  ["paint-tube", ["acrylic", "sơn dầu", "tuýp"]],
  ["paint-pan", ["dạng nén", "màu nén"]],
  ["paint-pots", ["màu nước", "màu vẽ", "màu gouache"]],
  ["brush", ["cọ"]],
  ["canvas", ["canvas", "khung vẽ", "giá vẽ", "toan"]],
  ["backpack", ["ba lô", "balo", "cặp"]],
  ["bottle", ["bình nước", "giữ nhiệt"]],
  ["teddy", ["gấu bông", "thú bông"]],
  ["mug", ["ly", "cốc", "tách"]],
  ["card", ["thiệp", "bưu thiếp"]],
];

/** Without a known word. Another category gets a parcel. */
const USUAL: Record<string, ProductKind> = {
  sach: "book",
  "so-tay": "exercise-book",
  "but-viet": "ballpoint",
};

const MOTIFS: [Motif, string[]][] = [
  ["capybara", ["capybara"]],
  ["panda", ["gấu trúc", "panda"]],
  ["bear", ["gấu", "bear"]],
  ["cat", ["mèo", "cat", "pet"]],
];

/** Only whole words: " kéo " is not in " lykeion ". */
const wordsOf = (text: string) =>
  ` ${text
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()} `;

const find = <T>(rows: [T, string[]][], text: string): T | undefined =>
  rows.find(([, words]) =>
    words.some((word) => text.includes(` ${word} `)),
  )?.[0];

type Named = {
  title: string;
  category: { slug: string } | null | undefined;
  tags: string[];
  variants: { color: string }[];
};

/** The model of a product, from its name. Its tags help an unclear name. */
export function lookOf({
  title,
  category,
  tags,
  variants,
}: Named): ProductLook {
  const name = wordsOf(title);
  const usual = USUAL[category?.slug ?? ""];
  const colors = Array.from(
    new Set(variants.map(({ color }) => color.trim().toLowerCase())),
  ).filter((color) => /^#([\da-f]{3}|[\da-f]{6})$/.test(color));
  return {
    kind:
      usual === "book"
        ? usual
        : (find(WORDS, name) ??
          find(WORDS, tags.map(wordsOf).join("|")) ??
          usual ??
          "parcel"),
    // "Gấu bông" is any soft toy. The animal comes after it.
    motif: find(MOTIFS, name.replace(" gấu bông ", " ")) ?? null,
    colors: colors.length > 0 ? colors : [TOWN_COLORS.blueLight],
  };
}
