import LoginForm from "@/components/auth/login-form";

// next-auth sends OAuth failures here as ?error=<type>.
const oauthMessage = (error?: string) => {
  if (!error) return undefined;
  if (error === "OAuthAccountNotLinked") {
    return "Email này đã có tài khoản. Bạn đăng nhập bằng cách đã dùng lần đầu (email và mật khẩu, Google hoặc Github). Nếu dùng email mà không nhớ mật khẩu, bạn bấm quên mật khẩu.";
  }
  return "Chưa đăng nhập được. Bạn thử lại nhé.";
};

const LogIn = ({ searchParams }: { searchParams: { error?: string } }) => {
  return <LoginForm oauthError={oauthMessage(searchParams.error)} />;
};

export default LogIn;
