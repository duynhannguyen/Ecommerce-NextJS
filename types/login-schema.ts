import * as z from "zod";

export const LoginSchema = z.object({
  email: z.string().email({
    message: "Email chưa đúng.",
  }),
  password: z.string().min(1, {
    message: "Bạn nhập mật khẩu nhé.",
  }),
  code: z.optional(z.string()),
});
