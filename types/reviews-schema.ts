import * as z from "zod";
import { MAX_ID } from "@/lib/parse-id";

export const ReviewSchema = z.object({
  productId: z.number().int().positive().max(MAX_ID),
  rating: z
    .number()
    .int({ message: "Số sao phải là số nguyên." })
    .min(1, { message: "Bạn chọn ít nhất 1 sao nhé." })
    .max(5, { message: "Nhiều nhất là 5 sao." }),
  comments: z
    .string()
    .trim()
    .min(1, { message: "Bạn viết vài chữ nhé." })
    .max(2000, { message: "Đánh giá dài tối đa 2000 ký tự." }),
});
