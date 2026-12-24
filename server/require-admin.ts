import type { Session } from "next-auth";
import { redirect } from "next/navigation";
import { auth } from "./auth";

/** For admin pages and server functions that are not safe actions. */
export async function requireAdmin(): Promise<Session> {
  const session = await auth();
  if (!session?.user?.id) redirect("/auth/login");
  if (session.user.role !== "admin") redirect("/dashboard/settings");
  return session;
}
