import type { Metadata } from "next";
import { Suspense } from "react";
import NewPasswordForm from "@/components/auth/new-password-form";

export const metadata: Metadata = { title: "Đặt mật khẩu mới" };

// The form reads the token from the URL, so the static HTML stops here.
const NewPass = () => (
  <Suspense>
    <NewPasswordForm />
  </Suspense>
);
export default NewPass;
