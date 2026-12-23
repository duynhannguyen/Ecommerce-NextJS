import { DashBoardNav } from "@/components/navigation/dashboard-nav";
import { auth } from "@/server/auth";
import type { Metadata } from "next";
import {
  BarChart,
  ClipboardList,
  GalleryHorizontal,
  Package,
  PenSquare,
  Settings,
  Shapes,
  Ticket,
  TicketPlus,
  Truck,
} from "lucide-react";
import React from "react";

export const metadata: Metadata = { robots: { index: false } };

const DashBoardLayout = async ({ children }: { children: React.ReactNode }) => {
  const session = await auth();

  const adminLinks =
    session?.user.role === "admin"
      ? [
          {
            label: "Quản lý đơn",
            path: "/dashboard/manage-orders",
            icon: <ClipboardList size={16} />,
          },
          {
            label: "Thống kê",
            path: "/dashboard/analytics",
            icon: <BarChart size={16} />,
          },
          {
            label: "Thêm sản phẩm",
            path: "/dashboard/add-product",
            icon: <PenSquare size={16} />,
          },
          {
            label: "Sản phẩm",
            path: "/dashboard/products",
            icon: <Package size={16} />,
          },
          {
            label: "Danh mục",
            path: "/dashboard/categories",
            icon: <Shapes size={16} />,
          },
          {
            label: "Banner",
            path: "/dashboard/banners",
            icon: <GalleryHorizontal size={16} />,
          },
          {
            label: "Mã giảm giá",
            path: "/dashboard/coupon",
            icon: <Ticket size={16} />,
          },
          {
            label: "Tạo mã",
            path: "/dashboard/coupon/create-coupon",
            icon: <TicketPlus size={16} />,
          },
        ]
      : [];

  const userLinks = [
    {
      label: "Đơn của tôi",
      path: "/dashboard/orders",
      icon: <Truck size={16} />,
    },
    {
      label: "Cài đặt",
      path: "/dashboard/settings",
      icon: <Settings size={16} />,
    },
  ] as const;
  const allLinks = [...adminLinks, ...userLinks];
  return (
    <div>
      <DashBoardNav allLinks={allLinks} />
      {children}
    </div>
  );
};

export default DashBoardLayout;
