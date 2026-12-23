import { z } from "zod";
import { IMAGE_HOSTS } from "@/lib/image-hosts.mjs";

const SHORT_PASSWORD = "Mật khẩu cần ít nhất 8 ký tự.";
const BOTH_PASSWORDS = "Bạn cần nhập cả mật khẩu cũ và mật khẩu mới.";

/**
 * For a new avatar only. SettingSchema takes any text, because the form also
 * sends the old value, which must not block the other settings.
 */
export const AvatarUrlSchema = z
  .string()
  .max(500)
  .refine((value) => {
    if (!URL.canParse(value)) return false;
    const { protocol, hostname } = new URL(value);
    return protocol === "https:" && IMAGE_HOSTS.includes(hostname);
  });

// No email here: changing it would skip verification.
export const SettingSchema = z
  .object({
    name: z.optional(z.string()),
    image: z.optional(z.string()),
    isTwoFactorEnabled: z.optional(z.boolean()),
    password: z.optional(z.string().min(8, SHORT_PASSWORD)),
    newPassword: z.optional(z.string().min(8, SHORT_PASSWORD)),
  })
  .superRefine(({ password, newPassword }, ctx) => {
    if (!password === !newPassword) return;
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: BOTH_PASSWORDS,
      path: [password ? "newPassword" : "password"],
    });
  });
