"use server";

import { EnterTownSchema } from "@/types/town-schema";
import { auth } from "../auth";
import { publicAction } from "../safe-action";
import { answer } from "../town/answer";
import { townDeps } from "../town/deps";
import * as town from "../town/profile";

/** For guests too: they get no account data, and the town stays open. */
const enterTown = publicAction
  .schema(EnterTownSchema)
  .action(async ({ parsedInput }) => {
    const userId = (await auth())?.user?.id;
    if (!userId) return { me: null };
    return answer(userId, () => town.enterTown(townDeps, userId, parsedInput));
  });

export { enterTown };
