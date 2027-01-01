import "server-only";
import { getEmailFrom, getSiteUrl, SITE } from "@/lib/site";
import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_APIKEY);

const send = async (to: string, subject: string, html: string) => {
  const { error } = await resend.emails.send({
    from: getEmailFrom(),
    to,
    subject: `${subject} | ${SITE.shortName}`,
    html,
  });

  if (error) {
    // Never log the html: it holds the token.
    console.error("Email not sent:", error.name, error.message);
    return { ok: false };
  }
  return { ok: true };
};

export const sendPasswordResetEmail = async (email: string, token: string) => {
  const confirmLink = `${getSiteUrl()}/auth/new-password?token=${encodeURIComponent(token)}`;
  return send(
    email,
    "Đặt lại mật khẩu",
    `<p>Bấm vào đây để <a href='${confirmLink}'>đặt lại mật khẩu</a>.</p>`
  );
};

export const sendTwoFactorTokenEmail = async (email: string, token: string) => {
  return send(
    email,
    "Mã đăng nhập của bạn",
    `<p>Mã đăng nhập của bạn: ${token}</p>`
  );
};

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
};
const escapeHtml = (text: string) =>
  text.replace(/[&<>"]/g, (sign) => ESCAPES[sign]);

export const sendFreeOrderEmail = async (
  email: string,
  orderId: number,
  lines: { title: string | null; variantName: string | null; quantity: number }[]
) => {
  const items = lines.map(({ title, variantName, quantity }) => {
    const name = variantName ? `${title} (${variantName})` : `${title}`;
    return `<li>${escapeHtml(name)} × ${quantity}</li>`;
  });
  return send(
    email,
    `Đã nhận đơn hàng #${orderId}`,
    `<p>Tiệm đã nhận đơn hàng #${orderId} của bạn. Đơn này 0 ₫, bạn không cần trả tiền.</p>` +
      `<ul>${items.join("")}</ul>` +
      `<p><a href='${getSiteUrl()}/dashboard/orders'>Xem đơn hàng của bạn</a></p>`
  );
};

const sendVerificationEmail = async (email: string, token: string) => {
  const confirmLink = `${getSiteUrl()}/auth/new-verification?token=${encodeURIComponent(token)}`;
  return send(
    email,
    "Xác nhận email",
    `<p>Bấm vào đây để <a href='${confirmLink}'>xác nhận email của bạn</a>.</p>`
  );
};

export default sendVerificationEmail;
