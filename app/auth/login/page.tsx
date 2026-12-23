import type { Metadata } from "next";
import LoginForm from "@/components/auth/login-form";
import { safeCallbackUrl } from "@/lib/safe-callback-url";

export const metadata: Metadata = { title: "Đăng nhập" };

// next-auth sends OAuth failures here as ?error=<type>.
const oauthMessage = (error?: string) => {
  if (!error) return undefined;
  if (error === "OAuthAccountNotLinked") {
    return "Email này đã có tài khoản. Bạn đăng nhập bằng cách đã dùng lần đầu (email và mật khẩu, Google hoặc Github). Nếu dùng email mà không nhớ mật khẩu, bạn bấm quên mật khẩu.";
  }
  return "Chưa đăng nhập được. Bạn thử lại nhé.";
};

const LogIn = ({
  searchParams,
}: {
  searchParams: { error?: string; callbackUrl?: string };
}) => {
  return (
    <LoginForm
      oauthError={oauthMessage(searchParams.error)}
      callbackUrl={safeCallbackUrl(searchParams.callbackUrl)}
    />
  );
};

export default LogIn;
