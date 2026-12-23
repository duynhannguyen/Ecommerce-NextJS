import type { Metadata } from "next";
import NewPasswordForm from "@/components/auth/new-password-form";

export const metadata: Metadata = { title: "Đặt mật khẩu mới" };

const NewPass = () => <NewPasswordForm />;
export default NewPass;
