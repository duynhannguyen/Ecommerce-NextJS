"use server";

import { AvatarUrlSchema, SettingSchema } from "@/types/settings-shema";
import { userAction } from "../safe-action";
import { auth } from "../auth";
import { db } from "..";
import { eq } from "drizzle-orm";
import { users } from "../schema";
import bcrypt from "bcrypt";
import { revalidatePath } from "next/cache";

const settings = userAction
  .schema(SettingSchema)
  .action(async ({ parsedInput: values, ctx }) => {
    const session = await auth();
    const existingUser = await db.query.users.findFirst({
      where: eq(users.id, ctx.userId),
    });
    if (!existingUser) {
      return { error: "Không tìm thấy tài khoản." };
    }
    if (session?.user.isOAuth) {
      values.password = undefined;
      values.newPassword = undefined;
      values.isTwoFactorEnabled = undefined;
    }

    const image =
      values.image && values.image !== existingUser.image
        ? values.image
        : undefined;
    if (image && !AvatarUrlSchema.safeParse(image).success) {
      return { error: "Ảnh đại diện không hợp lệ. Bạn tải ảnh lên lại nhé." };
    }

    // Stays undefined (not written) unless the old password matched.
    let passwordHash: string | undefined;
    if (values.password && values.newPassword) {
      if (
        !existingUser.password ||
        !(await bcrypt.compare(values.password, existingUser.password))
      ) {
        return { error: "Mật khẩu cũ không đúng." };
      }
      if (await bcrypt.compare(values.newPassword, existingUser.password)) {
        return { error: "Mật khẩu mới trùng với mật khẩu cũ." };
      }
      passwordHash = await bcrypt.hash(values.newPassword, 10);
    }
    await db
      .update(users)
      .set({
        twoFactorEnabled: values.isTwoFactorEnabled,
        name: values.name,
        password: passwordHash,
        image,
      })
      .where(eq(users.id, existingUser.id));
    revalidatePath("/dashboard/settings");
    return { success: "Đã lưu cài đặt." };
  });

export { settings };
