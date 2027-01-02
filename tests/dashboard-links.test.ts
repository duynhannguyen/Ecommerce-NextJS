import { expect, test } from "vitest";
import { activeLink, dashboardLinks } from "@/lib/dashboard-links";

const labels = (role?: string) => dashboardLinks(role).map((l) => l.label);

test("admin thấy menu theo đúng thứ tự", () => {
  expect(labels("admin")).toEqual([
    "Đơn hàng",
    "Sản phẩm",
    "Danh mục",
    "Banner",
    "Flash sale",
    "Mã giảm giá",
    "Thống kê",
    "Phố 3D",
    "Đơn của tôi",
    "Cài đặt",
  ]);
});

test.each([undefined, "user"])("vai trò %s chỉ thấy mục của mình", (role) => {
  expect(labels(role)).toEqual(["Đơn của tôi", "Cài đặt"]);
});

test.each([
  ["/dashboard/products", "Sản phẩm"],
  ["/dashboard/add-product", "Sản phẩm"],
  ["/dashboard/coupon/create-coupon", "Mã giảm giá"],
  ["/dashboard/orders", "Đơn của tôi"],
  ["/dashboard/manage-orders", "Đơn hàng"],
  ["/dashboard/flash-sales", "Flash sale"],
  ["/dashboard/flash-sales/new", "Flash sale"],
  ["/dashboard/flash-sales/12", "Flash sale"],
])("trang %s đánh dấu mục %s", (path, label) => {
  expect(activeLink(dashboardLinks("admin"), path)?.label).toBe(label);
});
