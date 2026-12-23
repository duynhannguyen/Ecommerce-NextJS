import type { Metadata } from "next";
import ResetForm from "@/components/auth/reset-form";

export const metadata: Metadata = { title: "Quên mật khẩu" };

const Reset = () => <ResetForm />;

export default Reset;
