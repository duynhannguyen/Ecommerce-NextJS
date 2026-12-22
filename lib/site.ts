export const SITE = {
  name: "Tiệm Sách Gấp Trang",
  shortName: "Gấp Trang",
  description: "Sách, sổ tay và đồ dùng học tập",
} as const;

type Env = Record<string, string | undefined>;

const stripTrailingSlash = (url: string) => url.replace(/\/+$/, "");

// Server only: the VERCEL_* variables are not exposed to the browser.
export function getSiteUrl(env: Env = process.env): string {
  if (env.NEXT_PUBLIC_SITE_URL) {
    return stripTrailingSlash(env.NEXT_PUBLIC_SITE_URL);
  }
  // Pulled Vercel variables on a dev machine must not send links to the live site.
  const onVercel =
    env.VERCEL_ENV === "production" || env.VERCEL_ENV === "preview";
  if (onVercel) {
    // A preview deployment must link to itself, not to production.
    const host =
      env.VERCEL_ENV === "preview"
        ? env.VERCEL_URL
        : env.VERCEL_PROJECT_PRODUCTION_URL;
    if (host) return `https://${stripTrailingSlash(host)}`;
  }

  if (!onVercel && env.NODE_ENV !== "production") return "http://localhost:3000";

  throw new Error(
    "Missing site URL: set NEXT_PUBLIC_SITE_URL or enable Vercel System Environment Variables"
  );
}

export function getEmailFrom(env: Env = process.env): string {
  return `${SITE.name} <${env.EMAIL_FROM || "onboarding@resend.dev"}>`;
}
