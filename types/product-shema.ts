import * as z from "zod";
import { isValidGtin } from "@/lib/gtin";
import { optionalText } from "./optional-text";
import { slugField } from "./slug-field";

const CHOOSE_CATEGORY = "Bạn chọn một danh mục.";

const gtin = z
  .string()
  .nullable()
  .transform((value, ctx) => {
    const digits = (value ?? "").replace(/[\s-]/g, "");
    if (!digits) return null;
    if (isValidGtin(digits)) return digits;
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Mã GTIN không đúng. Bạn kiểm tra lại các chữ số nhé.",
    });
    return z.NEVER;
  })
  .optional();

export const ProductSchema = z.object({
  id: z.number().optional(),
  title: z
    .string()
    .trim()
    .min(5, { message: "Tên sản phẩm cần ít nhất 5 ký tự." }),
  descriptions: z
    .string()
    .min(40, { message: "Mô tả cần ít nhất 40 ký tự." }),
  price: z.string(),
  categoryId: z
    .number({
      required_error: CHOOSE_CATEGORY,
      invalid_type_error: CHOOSE_CATEGORY,
    })
    .int(CHOOSE_CATEGORY)
    .positive(CHOOSE_CATEGORY),
  slug: slugField,
  author: optionalText(120),
  publisher: optionalText(120),
  brand: optionalText(120),
  gtin,
});
