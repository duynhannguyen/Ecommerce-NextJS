import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";

// The real actions open the database.
vi.mock("@/server/actions/toggle-active-code", () => ({
  toggleActiveCode: vi.fn(),
}));
vi.mock("@/server/actions/delete-code", () => ({
  deleteDiscountCode: vi.fn(),
}));

import CouponPage from "@/components/coupon/coupon-page";

test("hai bảng trống đều báo trống, chú thích nằm ngoài tbody", () => {
  const html = renderToStaticMarkup(
    createElement(CouponPage, { expiredCode: [], unExpiredCode: [] }),
  );

  expect(html).toContain("Chưa có mã nào");
  expect(html).toContain("Chưa có mã hết hạn");
  expect(html).not.toMatch(/<tbody[^>]*>(?:(?!<\/tbody>).)*<caption/);
});
