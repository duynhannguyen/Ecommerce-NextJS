import "server-only";
import { createSafeActionClient } from "next-safe-action";
import { redirect } from "next/navigation";
import { auth } from "./auth";

/** A server action that only an admin can run. */
export const adminAction = createSafeActionClient().use(async ({ next }) => {
  const session = await auth();
  if (session?.user?.role !== "admin") throw new Error("Unauthorized");
  return next({ ctx: {} });
});

/** For admin pages: call it before any data is read. */
export async function requireAdmin() {
  const session = await auth();
  if (!session) redirect("/auth/login");
  if (session.user.role !== "admin") redirect("/dashboard/settings");
}
