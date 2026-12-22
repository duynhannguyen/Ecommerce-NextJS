import { afterEach, beforeEach, expect, test, vi } from "vitest";

const send = vi.hoisted(() => vi.fn());
vi.mock("resend", () => ({
  Resend: class {
    emails = { send };
  },
}));

import sendVerificationEmail, {
  sendPasswordResetEmail,
  sendTwoFactorTokenEmail,
} from "@/server/actions/email";

const senders = [
  ["đặt lại mật khẩu", sendPasswordResetEmail, "Đặt lại mật khẩu | Gấp Trang"],
  ["mã đăng nhập", sendTwoFactorTokenEmail, "Mã đăng nhập của bạn | Gấp Trang"],
  ["xác nhận email", sendVerificationEmail, "Xác nhận email | Gấp Trang"],
] as const;

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://gaptrang.vn");
  vi.stubEnv("EMAIL_FROM", "a@b.vn");
  send.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

test.each(senders)("gửi email %s thành công", async (_, sender, subject) => {
  send.mockResolvedValue({ data: { id: "1" }, error: null });
  expect(await sender("khach@b.vn", "secret-token")).toEqual({ ok: true });
  expect(send).toHaveBeenCalledWith(
    expect.objectContaining({
      from: "Tiệm Sách Gấp Trang <a@b.vn>",
      to: "khach@b.vn",
      subject,
    })
  );
});

test.each(senders)("Resend lỗi khi gửi %s thì không ghi token ra log", async (_, sender) => {
  send.mockResolvedValue({ data: null, error: { name: "validation_error", message: "domain" } });
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  expect(await sender("khach@b.vn", "secret-token")).toEqual({ ok: false });
  expect(log).toHaveBeenCalled();
  expect(JSON.stringify(log.mock.calls)).not.toContain("secret-token");
});
