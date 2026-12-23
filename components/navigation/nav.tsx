import AccountMenu from "./account-menu";
import Link from "next/link";
import Logo from "./logo";
import { SITE } from "@/lib/site";
import CartDrawer from "../cart/cart-drawer";

// No session read here: the root layout would make every page dynamic.
const Nav = () => {
  return (
    <header className="py-2">
      <nav aria-label="Điều hướng chính">
        <ul className="flex items-center justify-between gap-2 sm:gap-4 md:gap-8">
          <li className="flex flex-1">
            <Link
              className="inline-flex h-16 items-center md:h-20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-md"
              href="/"
              aria-label={`${SITE.shortName}, về trang chủ`}
            >
              <Logo />
            </Link>
          </li>
          <li className="relative flex items-center justify-center">
            <CartDrawer />
          </li>
          <li className="flex items-center justify-center">
            <AccountMenu />
          </li>
        </ul>
      </nav>
    </header>
  );
};

export default Nav;
