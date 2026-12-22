import * as z from "zod";
import { CATEGORY_COLORS } from "@/lib/category-colors";
import { IMAGE_HOSTS } from "@/lib/image-hosts.mjs";
import { optionalText } from "./optional-text";
import { hasSlugText, slugField } from "./slug-field";

/** next/image fails on a host that the config does not list. */
const isShopImage = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && IMAGE_HOSTS.includes(url.hostname);
  } catch {
    return false;
  }
};

export const CategorySchema = z.object({
  id: z.number().int().positive().optional(),
  name: z
    .string()
    .trim()
    .min(2, { message: "Tên danh mục cần ít nhất 2 ký tự." })
    .max(60, { message: "Tên danh mục tối đa 60 ký tự." })
    .refine(hasSlugText, { message: "Tên danh mục cần có chữ hoặc số." }),
  slug: slugField,
  description: optionalText(300),
  color: z.enum(CATEGORY_COLORS, {
    errorMap: () => ({ message: "Bạn chọn một màu." }),
  }),
  image: z
    .string()
    .nullable()
    .refine((value) => !value || isShopImage(value), {
      message: "Ảnh không dùng được. Bạn tải ảnh lên lại nhé.",
    })
    .transform((value) => value || null)
    .optional(),
});

export const DeleteCategorySchema = z.object({
  id: z.number().int().positive(),
});

export const ReorderCategorySchema = z.object({
  id: z.number().int().positive(),
  direction: z.enum(["up", "down"]),
});
