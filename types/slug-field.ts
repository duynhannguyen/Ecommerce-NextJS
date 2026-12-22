import * as z from "zod";
import { stripAccents } from "@/lib/slug";

/** Without a letter or a digit, slugify has nothing to keep. */
export const hasSlugText = (value: string) =>
  /[a-z0-9]/i.test(stripAccents(value));

/** Empty: keep the current slug, or make one from the name. */
export const slugField = z
  .string()
  .max(200, { message: "Đường dẫn quá dài." })
  .refine((value) => !value.trim() || hasSlugText(value), {
    message: "Đường dẫn cần có chữ hoặc số.",
  })
  .optional();
