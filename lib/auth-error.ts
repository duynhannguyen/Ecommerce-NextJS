/** Auth.js sends a failed sign-in to the login page as `?error=<type>`. */
const MESSAGES: Record<string, string> = {
  OAuthAccountNotLinked:
    "Email này đã có tài khoản. Bạn đăng nhập bằng cách đã dùng lần đầu (email và mật khẩu, Google hoặc GitHub). Nếu dùng email mà không nhớ mật khẩu, bạn bấm quên mật khẩu.",
  AccessDenied: "Tài khoản này không được phép đăng nhập.",
  Configuration: "Hệ thống đăng nhập đang lỗi. Bạn thử lại sau nhé.",
  Verification:
    "Link đăng nhập không còn dùng được. Bạn đăng nhập lại để nhận link mới.",
};
const FALLBACK = "Chưa đăng nhập được. Bạn thử lại nhé.";

/** The value comes from the URL, so it is never part of the message. */
export function authErrorMessage(error: string | string[] | undefined) {
  if (!error) return undefined;
  return typeof error === "string" && Object.hasOwn(MESSAGES, error)
    ? MESSAGES[error]
    : FALLBACK;
}
