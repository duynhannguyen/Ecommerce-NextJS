export type DashboardLink = {
  label: string;
  path: string;
  /** Pages under this item that have their own address. */
  also?: string[];
};

const ADMIN_LINKS: DashboardLink[] = [
  { label: "Đơn hàng", path: "/dashboard/manage-orders" },
  {
    label: "Sản phẩm",
    path: "/dashboard/products",
    also: ["/dashboard/add-product"],
  },
  { label: "Danh mục", path: "/dashboard/categories" },
  { label: "Banner", path: "/dashboard/banners" },
  { label: "Flash sale", path: "/dashboard/flash-sales" },
  {
    label: "Mã giảm giá",
    path: "/dashboard/coupon",
    also: ["/dashboard/coupon/create-coupon"],
  },
  { label: "Thống kê", path: "/dashboard/analytics" },
  { label: "Phố 3D", path: "/dashboard/town" },
];

const USER_LINKS: DashboardLink[] = [
  { label: "Đơn của tôi", path: "/dashboard/orders" },
  { label: "Cài đặt", path: "/dashboard/settings" },
];

/** The menu of a role. The pages check the role again. */
export const dashboardLinks = (role: string | undefined) =>
  role === "admin" ? [...ADMIN_LINKS, ...USER_LINKS] : USER_LINKS;

export const activeLink = (links: DashboardLink[], pathname: string) =>
  links.find(
    ({ path, also }) =>
      path === pathname ||
      also?.includes(pathname) ||
      // A page under it, for example the edit page of one row.
      pathname.startsWith(`${path}/`),
  );
