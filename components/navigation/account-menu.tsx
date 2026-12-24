"use client";

import { LogIn } from "lucide-react";
import type { Session } from "next-auth";
import { getSession } from "next-auth/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "../ui/button";
import UserButton from "./user-button";

/** What the header shows of the signed-in user. */
export type Account = {
  name?: string | null;
  email?: string | null;
  image?: string | null;
};

export function accountOf(session: Session | null): Account | null {
  if (!session?.user) return null;
  const { name, email, image } = session.user;
  return { name, email, image };
}

const ACCOUNT_CHANGED = "account-changed";

/** Call after a change of the name or the avatar. */
export const refreshAccount = () =>
  window.dispatchEvent(new Event(ACCOUNT_CHANGED));

function LoginLink({ className }: { className: string }) {
  return (
    <Button asChild className={className}>
      <Link href="/auth/login">
        <LogIn aria-hidden="true" size={16} />{" "}
        <span className="max-sm:sr-only">Đăng nhập</span>
      </Link>
    </Button>
  );
}

/**
 * Reads the session in the browser, so that shop pages can be static. It reads
 * once per page load, when the visitor enters or leaves the /auth pages (the
 * root layout stays mounted across a sign-in), and after refreshAccount().
 */
export default function AccountMenu() {
  const inAuth = usePathname().startsWith("/auth");
  // undefined: not known yet. null: signed out, or the read failed.
  const [account, setAccount] = useState<Account | null | undefined>(undefined);

  useEffect(() => {
    let stale = false;
    const read = async () => {
      const session = await getSession({ broadcast: false }).catch(() => null);
      if (!stale) setAccount(accountOf(session));
    };
    // After a sign-in, "Đăng nhập" must not stay while the new session loads.
    if (!inAuth) setAccount((current) => current ?? undefined);
    read();
    window.addEventListener(ACCOUNT_CHANGED, read);
    return () => {
      stale = true;
      window.removeEventListener(ACCOUNT_CHANGED, read);
    };
  }, [inAuth]);

  // One fixed size for every state, so that the header does not move.
  return (
    <div className="relative flex h-11 w-11 items-center justify-end sm:w-32">
      {account === undefined ? (
        <>
          <div
            aria-hidden="true"
            className="h-full w-full animate-pulse rounded-full bg-muted"
          />
          <noscript className="absolute inset-0">
            <LoginLink className="flex h-11 w-full gap-2 px-0 sm:px-4" />
          </noscript>
        </>
      ) : account === null ? (
        <LoginLink className="flex h-11 w-full gap-2 px-0 sm:px-4" />
      ) : (
        <UserButton user={account} />
      )}
    </div>
  );
}
