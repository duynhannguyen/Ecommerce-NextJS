import { z } from "zod";

const BOTH_PASSWORDS = "Bạn cần nhập cả mật khẩu cũ và mật khẩu mới.";

// No email here: changing it would skip verification.
export const SettingSchema = z
  .object({
    name: z.optional(z.string()),
    image: z.optional(z.string()),
    isTwoFactorEnabled: z.optional(z.boolean()),
    password: z.optional(z.string().min(8)),
    newPassword: z.optional(z.string().min(8)),
  })
  .superRefine(({ password, newPassword }, ctx) => {
    if (!password === !newPassword) return;
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: BOTH_PASSWORDS,
      path: [password ? "newPassword" : "password"],
    });
  });
