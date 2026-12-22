import { auth } from "@/server/auth";
import UserButton from "./user-button";
import { Button } from "../ui/button";
import Link from "next/link";
import { LogIn } from "lucide-react";
import Logo from "./logo";
import { SITE } from "@/lib/site";
import CartDrawer from "../cart/cart-drawer";

const Nav = async () => {
  const session = await auth();
  return (
    <header className="py-2">
      <nav aria-label="Main navigation">
        <ul className="flex items-center justify-between gap-4 md:gap-8">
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
          {!session ? (
            <li className="flex items-center justify-center">
              <Button asChild className="flex gap-2">
                <Link href="/auth/login">
                  <LogIn aria-hidden="true" size={16} /> <span>Login</span>
                </Link>
              </Button>
            </li>
          ) : (
            <li className="flex items-center justify-center">
              <UserButton user={session.user} expires={session.expires} />
            </li>
          )}
        </ul>
      </nav>
    </header>
  );
};

export default Nav;
