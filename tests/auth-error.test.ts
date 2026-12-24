import { expect, test } from "vitest";
import { authErrorMessage } from "@/lib/auth-error";

const DEFAULT = "Chưa đăng nhập được. Bạn thử lại nhé.";

test("không có lỗi thì không có thông báo", () => {
  expect(authErrorMessage(undefined)).toBeUndefined();
  expect(authErrorMessage("")).toBeUndefined();
});

test.each([
  ["OAuthAccountNotLinked", "Email này đã có tài khoản."],
  ["AccessDenied", "không được phép"],
  ["Configuration", "Hệ thống đăng nhập đang lỗi"],
  ["Verification", "Link đăng nhập không còn dùng được"],
])("%s có thông báo riêng", (error, part) => {
  expect(authErrorMessage(error)).toContain(part);
});

test.each([
  "CredentialsSignin",
  "<script>alert(1)</script>",
  "toString",
  "__proto__",
])("giá trị lạ %s dùng thông báo chung, không lặp lại giá trị", (error) => {
  expect(authErrorMessage(error)).toBe(DEFAULT);
});

test("tham số lặp lại trong URL vẫn là một thông báo", () => {
  expect(authErrorMessage(["AccessDenied", "x"])).toBe(DEFAULT);
});
