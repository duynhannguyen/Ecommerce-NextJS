"use server";

import { userAction } from "../safe-action";
import { answer } from "../town/answer";
import { townDeps } from "../town/deps";
import * as town from "../town/profile";
import { claimReward as claim } from "../town/rewards";
import { setShare } from "../town/share";
import {
  BuyDecorationSchema,
  ClaimRewardSchema,
  CollectCraneSchema,
  FinishQuestSchema,
  HideBoughtSchema,
  SaveLookSchema,
  SaveRoomSchema,
  ShareRoomSchema,
} from "@/types/town-schema";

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

const hideBought = userAction
  .schema(HideBoughtSchema)
  .action(({ parsedInput: { hidden }, ctx: { userId } }) =>
    answer(userId, () => town.hideBought(townDeps, userId, hidden)),
  );

const saveLook = userAction
  .schema(SaveLookSchema)
  .action(async ({ parsedInput: { look }, ctx: { userId } }) => {
    await town.saveLook(townDeps, userId, look);
    return { success: true };
  });

const shareRoom = userAction
  .schema(ShareRoomSchema)
  .action(({ parsedInput, ctx: { userId } }) =>
    answer(userId, () => setShare(townDeps.db, userId, parsedInput)),
  );

const claimReward = userAction
  .schema(ClaimRewardSchema)
  .action(({ parsedInput: { milestone }, ctx: { userId } }) =>
    answer(userId, () => claim(townDeps, userId, milestone)),
  );

export { buyDecoration };
export { claimReward };
export { collectCrane };
export { finishQuest };
export { hideBought };
export { saveLook };
export { saveRoom };
export { shareRoom };
