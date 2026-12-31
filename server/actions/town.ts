"use server";

import { ActionError, publicAction, userAction } from "../safe-action";
import { auth } from "../auth";
import { errorKind } from "../orders/log-failure";
import { townDeps } from "../town/deps";
import * as town from "../town/profile";
import {
  BuyDecorationSchema,
  CollectCraneSchema,
  EnterTownSchema,
  FinishQuestSchema,
  SaveLookSchema,
  SaveRoomSchema,
} from "@/types/town-schema";

const NOT_SAVED = "Chưa lưu được. Bạn thử lại nhé.";

/** The new state after a change, or the reason why there is none. */
async function answer(
  userId: string,
  change: () => Promise<town.Refusal | void>,
) {
  try {
    const refused = await change();
    if (refused) return refused;
    const me = await town.readTown(townDeps, userId);
    return me ? { me } : { error: NOT_SAVED };
  } catch (error) {
    console.error("Town change failed", errorKind(error));
    throw new ActionError(NOT_SAVED);
  }
}

/** For guests too: they get no account data, and the town stays open. */
const enterTown = publicAction
  .schema(EnterTownSchema)
  .action(async ({ parsedInput }) => {
    const userId = (await auth())?.user?.id;
    if (!userId) return { me: null };
    return answer(userId, () => town.enterTown(townDeps, userId, parsedInput));
  });

const collectCrane = userAction
  .schema(CollectCraneSchema)
  .action(({ parsedInput, ctx: { userId } }) =>
    answer(userId, () => town.collectCrane(townDeps, userId, parsedInput)),
  );

const finishQuest = userAction
  .schema(FinishQuestSchema)
  .action(({ parsedInput, ctx: { userId } }) =>
    answer(userId, () => town.finishQuest(townDeps, userId, parsedInput)),
  );

const buyDecoration = userAction
  .schema(BuyDecorationSchema)
  .action(({ parsedInput: { id }, ctx: { userId } }) =>
    answer(userId, () => town.buyDecoration(townDeps, userId, id)),
  );

const saveRoom = userAction
  .schema(SaveRoomSchema)
  .action(({ parsedInput: { layout }, ctx: { userId } }) =>
    answer(userId, () => town.saveRoom(townDeps, userId, layout)),
  );

const saveLook = userAction
  .schema(SaveLookSchema)
  .action(async ({ parsedInput: { look }, ctx: { userId } }) => {
    await town.saveLook(townDeps, userId, look);
    return { success: true };
  });

export {
  buyDecoration,
  collectCrane,
  enterTown,
  finishQuest,
  saveLook,
  saveRoom,
};
