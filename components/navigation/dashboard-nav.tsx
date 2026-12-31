"use client";

import {
  BarChart,
  ClipboardList,
  GalleryHorizontal,
  Package,
  Settings,
  Shapes,
  Store,
  Ticket,
  Truck,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { activeLink, type DashboardLink } from "@/lib/dashboard-links";

const ICONS: Record<string, LucideIcon> = {
  "/dashboard/manage-orders": ClipboardList,
  "/dashboard/products": Package,
  "/dashboard/categories": Shapes,
  "/dashboard/banners": GalleryHorizontal,
  "/dashboard/coupon": Ticket,
  "/dashboard/analytics": BarChart,
  "/dashboard/town": Store,
  "/dashboard/orders": Truck,
  "/dashboard/settings": Settings,
};

/** A column from 1024px. Below that one row that scrolls sideways. */
export const DashBoardNav = ({ links }: { links: DashboardLink[] }) => {
  const active = activeLink(links, usePathname())?.path;
  const list = useRef<HTMLUListElement>(null);

  // Only the row scrolls: scrollIntoView can move the page too.
  useEffect(() => {
    const row = list.current;
    const item = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!row || !item) return;
    const rowBox = row.getBoundingClientRect();
    const itemBox = item.getBoundingClientRect();
    row.scrollLeft +=
      itemBox.left - rowBox.left - (rowBox.width - itemBox.width) / 2;
  }, [active]);

  return (
    <nav
      aria-label="Trang quản lý"
      className="min-w-0 lg:sticky lg:top-[calc(var(--header-height)+1rem)] lg:self-start"
    >
      <ul ref={list} className="flex gap-2 overflow-x-auto p-1 lg:flex-col">
        {links.map(({ label, path }) => {
          const Icon = ICONS[path];
          return (
            <li key={path} className="shrink-0">
              <Link
                href={path}
                aria-current={path === active ? "page" : undefined}
                className="flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-semibold hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
              >
                {Icon && <Icon aria-hidden="true" size={16} />}
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};
