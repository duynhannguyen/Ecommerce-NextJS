import { createSafeActionClient } from "next-safe-action";
import { GENERIC_ERROR } from "@/lib/generic-error";
import { auth } from "./auth";

/** An error whose message is safe to show to the user. */
export class ActionError extends Error {}

/**
 * Declare an action first and export it after: `const x = adminAction...;`
 * then `export { x };`. With `export const x = adminAction...` Next.js 14 makes
 * the handler a public endpoint of its own, without the checks below.
 * `npm run build` fails if one is left (scripts/check-action-endpoints.mjs).
 */
export const publicAction = createSafeActionClient({
  handleReturnedServerError: (error) =>
    error instanceof ActionError ? error.message : GENERIC_ERROR,
  handleServerErrorLog: (error) => {
    if (!(error instanceof ActionError)) {
      console.error("Action error:", error.stack ?? error.message);
    }
  },
});

export const userAction = publicAction.use(async ({ next }) => {
  const session = await auth();
  if (!session?.user?.id) throw new ActionError("Bạn cần đăng nhập");

  return next({
    ctx: {
      userId: session.user.id,
      role: session.user.role,
      email: session.user.email ?? "",
    },
  });
});

export const adminAction = userAction.use(async ({ next, ctx }) => {
  if (ctx.role !== "admin") {
    throw new ActionError("Bạn không có quyền làm việc này");
  }
  return next({ ctx });
});
