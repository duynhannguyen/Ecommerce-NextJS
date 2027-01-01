import { afterEach, beforeEach, expect, test, vi } from "vitest";

const send = vi.hoisted(() => vi.fn());
vi.mock("resend", () => ({
  Resend: class {
    emails = { send };
  },
}));

import sendVerificationEmail, {
  sendFreeOrderEmail,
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

test("email đơn 0 ₫ có số đơn, các món và link; tên món không thành HTML", async () => {
  send.mockResolvedValue({ data: { id: "1" }, error: null });
  await sendFreeOrderEmail("khach@b.vn", 7, [
    { title: "Bút <b>gel</b> & mực", variantName: "Xanh", quantity: 2 },
  ]);
  const { to, subject, html } = send.mock.calls[0][0];
  expect(to).toBe("khach@b.vn");
  expect(subject).toBe("Đã nhận đơn hàng #7 | Gấp Trang");
  expect(html).toContain("Bút &lt;b&gt;gel&lt;/b&gt; &amp; mực (Xanh) × 2");
  expect(html).toContain("https://gaptrang.vn/dashboard/orders");
});
