import Link from "next/link";
import CartDrawer from "@/components/cart/cart-drawer";
import AccountMenu from "@/components/navigation/account-menu";
import Logo from "@/components/navigation/logo";
import { SITE } from "@/lib/site";
import { getNavCategories, getSaleWindows } from "@/server/catalog/nav";
import CategoryNav from "./category-nav";
import HeaderSearch from "./header-search";
import ThemeToggle from "./theme-toggle";

/**
 * No session read here: the root layout would make every page dynamic.
 * --header-height in globals.css is the height of these rows: change both.
 */
export default async function Header() {
  const categories = await getNavCategories();
  const sales = await getSaleWindows();
  return (
    // Not sticky on a short screen (a phone on its side), where it would cover
    // too much of the page.
    <header data-site-header className="sticky top-0 z-40 border-b bg-background [@media(max-height:500px)]:static">
      <div className="mx-auto max-w-8xl">
        <div className="flex flex-wrap items-center gap-x-1 px-4 sm:gap-x-3 md:h-[72px] md:flex-nowrap md:gap-x-4 md:px-12">
          <Link
            href="/"
            aria-label={`${SITE.shortName}, về trang chủ`}
            className="group inline-flex h-14 items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <Logo />
          </Link>
          {/* A full row of its own on a phone. */}
          <div className="order-last w-full pb-2 md:order-none md:w-auto md:min-w-0 md:flex-1 md:pb-0">
            <HeaderSearch />
          </div>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <ThemeToggle />
            <AccountMenu />
            <CartDrawer />
          </div>
        </div>
        <CategoryNav
          categories={categories}
          sales={sales.windows}
          asOf={sales.asOf}
        />
      </div>
    </header>
  );
}
