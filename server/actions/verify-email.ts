"use server";

import { createSafeActionClient } from "next-safe-action";
import { z } from "zod";
import { newVerification } from "./tokens";

const verifyEmail = createSafeActionClient()
  .schema(z.object({ token: z.string().uuid() }))
  .action(({ parsedInput: { token } }) => newVerification(token));

// Not "export const": Next.js 14 then makes the handler below it a public
// endpoint of its own, which skips the schema and the permission check.
export { verifyEmail };
