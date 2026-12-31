import { expect, test } from "vitest";
import {
  PRODUCT_MODELS,
  productModel,
} from "@/components/town/models/products";
import { PaperModel } from "@/components/town/models/paper-model";
import {
  lookOf,
  PRODUCT_KINDS,
  type ProductKind,
} from "@/lib/town/product-look";
import { product } from "./helpers/town";

const kindOf = (title: string, category: string | null, tags: string[] = []) =>
  lookOf(product(1, category, { title, tags })).kind;

const PENS: [string, ProductKind][] = [
  ["Bút Máy Chipy - Thiên Long FTC-020", "fountain-pen"],
  ["Hộp 6 Ống Mực Bút Máy Chipy", "ink"],
  ["Bút Chì Gỗ HB Maped", "pencil"],
  ["Bút Gel Pentel Energel Infree 0.5mm", "gel-pen"],
  ["Bút Dạ Quang Hai Đầu Thiên Long HL-03", "highlighter"],
  ["Bút Bi Bấm Thiên Long TL-027", "ballpoint"],
  ["Bút Chì Kim Pentel A255 0.5mm", "mechanical-pencil"],
  ["Bộ Bút Lông 20 Màu Colokit Thiên Long FP-C03", "felt-pens"],
  ["Bút Lông Bảng Thiên Long WB-02", "marker"],
  ["Bút Lăn Bi Deli EQ300 0.5mm", "gel-pen"],
  ["Ruột Chì Pentel Ain Stein HB 0.5mm", "leads"],
  ["Một cây bút tên lạ", "ballpoint"],
  ["Món không rõ tên", "ballpoint"],
];
const TOOLS: [string, ProductKind][] = [
  ["Kéo Học Sinh 180 mm - Deli ENS055", "scissors"],
  ["Máy Tính Khoa Học Casio fx-580VN X", "calculator"],
  ["Thước Kẻ Trong Suốt Deli", "ruler"],
  ["Gọt Bút Chì Hai Lỗ Deli E0551", "sharpener"],
  ["Compa Học Sinh Maped Kid 191610", "compass"],
  ["Hồ Khô Deli One Piece 8g A248", "glue"],
  ["Bút Sáp Vặn 18 Màu Colokit Doraemon", "crayons"],
  ["Gôm Mềm Pentel Ain ZEAH06", "eraser"],
  ["Xóa Kéo Dạng Bút Plus Whiper WH-1905", "correction-tape"],
  ["Giấy Note Hình Trái Cây Deli", "sticky-notes"],
  ["Giấy Thủ Công 12 Màu Colokit GTC-C003", "craft-paper"],
  ["Đất Nặn 6 Màu Kiddy Clay 100g", "clay"],
  ["Màu Nước 8 Màu Thiên Long WACO 03", "paint-pots"],
  ["Bấm Kim Mini Gấu Trúc Deli 453", "stapler"],
  ["Hộp 12 Kẹp Bướm Deli 15mm", "clips"],
  ["Ba Lô Học Sinh Thiên Long Lite BP-038", "backpack"],
  ["Món không rõ tên", "parcel"],
];
const NOTEBOOKS: [string, ProductKind][] = [
  ["Sổ Lò Xo Capybara - Không Kẻ 154 Trang", "spiral-notebook"],
  ["Sổ Kế Hoạch Để Bàn Klong Standing Planner B6", "planner"],
  ["Vở Campus Couple B5 Kẻ Ngang Có Chấm 120 Trang", "exercise-book"],
  ["Sổ Tay Bìa Da Mini A6 Deli 192 Trang", "leather-notebook"],
  ["Sổ Bìa Còng 6 Lỗ A5 Sworld CF1271", "binder"],
  ["Món không rõ tên", "exercise-book"],
];
const GIFTS: [string, ProductKind][] = [
  ["Cọ Vẽ Đầu Tròn", "brush"],
  ["Màu Acrylic 12 Tuýp", "paint-tube"],
  ["Khung Vẽ Canvas 30x40", "canvas"],
  ["Gấu Bông Nhỏ", "teddy"],
  ["Ly Sứ Hình Mèo", "mug"],
  ["Thiệp Sinh Nhật", "card"],
  ["Bút Chì Màu Nước 36 Màu Deli EC114", "color-pencils"],
  ["Màu Nước Dạng Nén 24 Màu Deli EC152", "paint-pan"],
  ["Giấy Vẽ Màu Nước A4 300gsm Mont Marte 12 Tờ", "sketch-pad"],
  ["Gôm Đất Sét Phác Thảo Faber-Castell Kneadable", "eraser"],
  ["Cốc Giữ Nhiệt Snoopy Ombre Kèm Ống Hút", "bottle"],
  ["Túi Đựng Bút Vải Hình Mèo Tam Thể", "pencil-case"],
  ["Gấu Bông Mèo Tuxedo Đen Trắng", "teddy"],
  ["Hộp Quà Tặng Văn Phòng Phẩm Secret Garden", "parcel"],
];
test.each([
  ...PENS.map((row) => ["but-viet", ...row] as const),
  ...TOOLS.map((row) => ["dung-cu-hoc-tap", ...row] as const),
  ...NOTEBOOKS.map((row) => ["so-tay", ...row] as const),
  ...GIFTS.map((row) => ["qua-tang", ...row] as const),
])("%s: %s có mẫu %s", (category, title, kind) => {
  expect(kindOf(title, category)).toBe(kind);
});

test("món trong danh mục Sách luôn là quyển sách, dù tên có chữ gì", () => {
  expect(kindOf("Cây Bút Chì Và Hộp Quà", "sach")).toBe("book");
  expect(kindOf("Nhà Giả Kim", "sach")).toBe("book");
});

test("tên không rõ thì xem nhãn, tên rõ thì tên thắng", () => {
  expect(kindOf("Deli E0551", "dung-cu-hoc-tap", ["gọt bút chì"])).toBe(
    "sharpener",
  );
  expect(kindOf("Compa Maped", "dung-cu-hoc-tap", ["kéo"])).toBe("compass");
});

test("chỉ khớp nguyên từ, và chữ dựng sẵn hay tổ hợp đều được", () => {
  expect(kindOf("Lykeion", "qua-tang")).toBe("parcel");
  expect(kindOf("Thước Kẻ".normalize("NFD"), "dung-cu-hoc-tap")).toBe("ruler");
  expect(kindOf("KÉO, HỒ", null)).toBe("scissors");
});

test("màu lấy từ các phân loại, mỗi màu một lần, và hình con vật từ tên", () => {
  const variant = (id: number, color: string) => ({
    id,
    label: "",
    color,
    stock: 1,
    images: [],
  });
  const look = lookOf(
    product(1, "so-tay", {
      title: "Sổ Bìa Da Họa Tiết Mèo",
      variants: [
        variant(1, "#ff0000"),
        variant(2, "#FF0000"),
        variant(3, "#00ff00"),
        variant(4, "lạ"),
      ],
    }),
  );
  expect(look).toEqual({
    kind: "leather-notebook",
    motif: "cat",
    colors: ["#ff0000", "#00ff00"],
  });
  expect(lookOf(product(1, null, { variants: [] })).colors).toHaveLength(1);
});

test('thú bông: con vật là chữ sau "gấu bông"', () => {
  const motifOf = (title: string) =>
    lookOf(product(1, "qua-tang", { title })).motif;
  expect(motifOf("Gấu Bông Mèo Tuxedo Đen Trắng")).toBe("cat");
  expect(motifOf("Gấu Bông Gấu Trúc Mini Pandi")).toBe("panda");
  expect(motifOf("Gấu Bông Capybara Đội Quả Quýt")).toBe("capybara");
  expect(motifOf("Gấu Bông Nhỏ")).toBeNull();
});

test.each(PRODUCT_KINDS)("mẫu %s vừa một chỗ trên kệ và nhẹ", (kind) => {
  for (const colors of [["#2453e6"], ["#000000", "#ffffff", "#f00", "#0f0"]]) {
    const model = new PaperModel();
    PRODUCT_MODELS[kind](model, { kind, motif: "cat", colors });
    const geometry = model.build();
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    expect(geometry.attributes.position.count / 3).toBeLessThan(1500);
    expect(min.y).toBeGreaterThanOrEqual(-0.02);
    expect(max.y).toBeLessThanOrEqual(0.88);
    expect(max.y).toBeGreaterThan(0.2);
    // Its neighbour is 0.8 to the side, and the shelf is 0.5 deep.
    expect(Math.max(max.x, -min.x)).toBeLessThanOrEqual(0.4);
    expect(max.z).toBeLessThanOrEqual(0.27);
    expect(min.z).toBeGreaterThanOrEqual(-0.27);
  }
});

test("cùng dáng cùng màu thì dùng chung một mẫu", () => {
  const look = () => lookOf(product(1, "but-viet"));
  expect(productModel(look())).toBe(productModel(look()));
});
