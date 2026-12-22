import { z } from "zod";

export const VerifyEmailSchema = z.object({
  token: z.string().min(1),
  password: z.string().min(1, "Bạn nhập mật khẩu nhé."),
});
