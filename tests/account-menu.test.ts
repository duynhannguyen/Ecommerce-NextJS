import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({}),
}));

import AccountMenu, { accountOf } from "@/components/navigation/account-menu";

test("menu chỉ giữ tên, email và ảnh từ phiên", () => {
  const session = {
    expires: "2030-01-01",
    user: {
      id: "1",
      name: "An",
      email: "a@x.vn",
      image: "",
      role: "admin",
      isOAuth: false,
      isTwoFactorEnabled: true,
    },
  };
  expect(accountOf(session)).toEqual({
    name: "An",
    email: "a@x.vn",
    image: "",
  });
  // Signed out, or the read failed: getSession answers null.
  expect(accountOf(null)).toBeNull();
});

test("HTML từ server: khung giữ chỗ, link đăng nhập chỉ khi không có JavaScript", () => {
  const html = renderToStaticMarkup(createElement(AccountMenu));
  const [shown, noscript] = html.split("<noscript");

  expect(shown).toContain("animate-pulse");
  expect(shown).not.toContain("Đăng nhập");
  expect(noscript).toContain('href="/auth/login"');
});
