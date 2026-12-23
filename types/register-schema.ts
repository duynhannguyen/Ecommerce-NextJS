import * as z from "zod";

export const RegisterSchema = z.object({
  email: z.string().email({ message: "Email chưa đúng." }),
  password: z.string().min(8, {
    message: "Mật khẩu cần ít nhất 8 ký tự.",
  }),
  name: z.string().min(4, {
    message: "Tên cần ít nhất 4 ký tự.",
  }),
});
