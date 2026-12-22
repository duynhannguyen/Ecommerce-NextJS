"use server";
import { getEmailFrom, getSiteUrl, SITE } from "@/lib/site";
import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_APIKEY);

// Not exported: every export of a "use server" file is a public action.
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
  const confirmLink = `${getSiteUrl()}/auth/new-password?token=${token}`;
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

const sendVerificationEmail = async (email: string, token: string) => {
  const confirmLink = `${getSiteUrl()}/auth/new-verification?email=${email}`;
  return send(
    email,
    "Xác nhận email",
    `<p>Bấm vào đây để <a href='${confirmLink}'>xác nhận email của bạn</a>.</p>`
  );
};

export default sendVerificationEmail;
