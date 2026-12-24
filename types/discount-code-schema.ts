import * as z from "zod";

export const discountCodeSchema = z
  .object({
    couponCode: z
      .string()
      .trim()
      .min(3, { message: "Mã cần ít nhất 3 ký tự." }),
    discountType: z.enum(["Percented", "Fixed"]).default("Percented"),
    discountAmount: z.coerce
      .number({ invalid_type_error: "Mức giảm phải là số." })
      .int("Mức giảm phải là số nguyên.")
      .min(1, { message: "Mức giảm phải từ 1 trở lên." }),
    limit: z.preprocess(
      // An emptied box means no limit.
      (value) => (value === 0 || value === "" ? undefined : value),
      z.coerce
        .number({ invalid_type_error: "Số lượt dùng phải là số." })
        .int("Số lượt dùng phải là số nguyên.")
        .min(1, { message: "Số lượt dùng phải từ 1 trở lên." })
        .optional()
    ),
    allProduct: z.coerce.boolean(),
    products: z.array(z.number()).optional(),
    expiresAt: z.preprocess(
      // An emptied date box means no end date.
      (value) => (value === "" ? undefined : value),
      z.coerce
        // An unreadable date has its own issue code, so it needs a map.
        .date({ errorMap: () => ({ message: "Ngày hết hạn chưa đúng." }) })
        .min(new Date(), {
          message: "Ngày hết hạn phải ở tương lai.",
        })
        .optional()
    ),
  })
  .refine(
    (data) => data.discountAmount <= 100 || data.discountType !== "Percented",
    {
      path: ["discountAmount"],
      message: "Giảm theo phần trăm thì tối đa là 100.",
    }
  )
  .refine((data) => !data.allProduct || data.products?.length === 0, {
    path: ["products"],
    message: "Bạn đã chọn tất cả sản phẩm, nên không chọn riêng từng sản phẩm.",
  })
  .refine((data) => data.allProduct || data.products?.length !== 0, {
    path: ["products"],
    message: "Bạn chọn ít nhất một sản phẩm, hoặc áp dụng cho tất cả.",
  });
