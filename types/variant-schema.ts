import * as z from "zod";
import { optionalText } from "./optional-text";

const WHOLE_STOCK = "Tồn kho phải là số nguyên.";

const stockValue = z
  .number({ invalid_type_error: WHOLE_STOCK })
  .int(WHOLE_STOCK)
  .min(0, { message: "Tồn kho không được âm" })
  .max(100000, { message: "Tồn kho tối đa là 100000" })
  .nullable();

/** What an admin types in a stock box. An empty box means "not tracked". */
export const StockInputSchema = z.preprocess((value) => {
  if (typeof value !== "string") return value;
  const text = value.trim();
  if (text === "") return null;
  // Number() also reads "1e3" and "0x10", so only digits pass.
  return /^\d+$/.test(text) ? Number(text) : Number.NaN;
}, stockValue);

export const SetStockSchema = z.object({
  variantId: z.number().int().positive(),
  stock: stockValue,
  /** The stock that the admin saw. */
  expected: z.number().int().nullable(),
});

export const SetHiddenSchema = z.object({
  kind: z.enum(["product", "variant"]),
  id: z.number().int().positive(),
  hidden: z.boolean(),
});

export const VariantSchema = z.object({
  productId: z.number(),
  id: z.number().optional(),
  editMode: z.boolean(),
  stock: StockInputSchema.optional(),
  productType: z
    .string()
    .min(3, { message: "Tên phân loại cần ít nhất 3 ký tự." }),
  label: optionalText(60),
  color: z
    .string()
    .min(3, { message: "Bạn chọn một màu." }),
  tag: z
    .array(z.string())
    .min(1, { message: "Bạn thêm ít nhất một tag." }),
  variantImages: z
    .array(
      z.object({
        url: z.string().refine((url) => url.search("blob:") !== 0, {
          message: "Bạn đợi ảnh tải lên xong nhé.",
        }),
        size: z.number(),
        key: z.string().optional(),
        id: z.string().optional(),
        name: z.string(),
      })
    )
    .min(1, { message: "Bạn thêm ít nhất một ảnh." }),
});
