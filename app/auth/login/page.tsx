import type { Metadata } from "next";
import LoginForm from "@/components/auth/login-form";
import { authErrorMessage } from "@/lib/auth-error";
import { safeCallbackUrl } from "@/lib/safe-callback-url";

export const metadata: Metadata = { title: "Đăng nhập" };

const LogIn = ({
  searchParams,
}: {
  searchParams: { error?: string | string[]; callbackUrl?: string };
}) => {
  return (
    <LoginForm
      oauthError={authErrorMessage(searchParams.error)}
      callbackUrl={safeCallbackUrl(searchParams.callbackUrl)}
    />
  );
};

export default LogIn;
