import { z } from "zod";

export const newPasswordSchema = z.object({
  password: z.string().min(8, "Mật khẩu cần ít nhất 8 ký tự."),
  token: z.string().nullable().optional(),
});
