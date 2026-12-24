import { expect, test } from "vitest";
import { getEmailFrom, getSiteUrl } from "@/lib/site";

test("ưu tiên NEXT_PUBLIC_SITE_URL và bỏ gạch chéo cuối", () =>
  expect(getSiteUrl({ NEXT_PUBLIC_SITE_URL: "https://gaptrang.vn/" })).toBe("https://gaptrang.vn"));

test("dùng địa chỉ production của Vercel khi chưa có domain", () =>
  expect(getSiteUrl({ VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app", VERCEL_ENV: "production" })).toBe("https://x.vercel.app"));

test("bản preview dùng địa chỉ của chính nó", () =>
  expect(getSiteUrl({ VERCEL_ENV: "preview", VERCEL_URL: "x-git-a.vercel.app", VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app" })).toBe("https://x-git-a.vercel.app"));

test("máy dev dùng localhost", () =>
  expect(getSiteUrl({ NODE_ENV: "development" })).toBe("http://localhost:3000"));

test("production không có địa chỉ thì báo lỗi", () =>
  expect(() => getSiteUrl({ VERCEL_ENV: "production" })).toThrow(/NEXT_PUBLIC_SITE_URL/));

test("địa chỉ gửi lấy từ EMAIL_FROM, chưa có thì dùng địa chỉ thử của Resend", () => {
  expect(getEmailFrom({ EMAIL_FROM: "a@b.vn" })).toBe("Tiệm Sách Gấp Trang <a@b.vn>");
  expect(getEmailFrom({})).toBe("Tiệm Sách Gấp Trang <onboarding@resend.dev>");
});

test("bản build production không có địa chỉ thì báo lỗi", () =>
  expect(() => getSiteUrl({ NODE_ENV: "production" })).toThrow(/NEXT_PUBLIC_SITE_URL/));

test("máy dev có biến Vercel kéo về vẫn dùng localhost", () =>
  expect(
    getSiteUrl({
      NODE_ENV: "development",
      VERCEL_ENV: "development",
      VERCEL_URL: "x-git-a.vercel.app",
      VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app",
    })
  ).toBe("http://localhost:3000"));
