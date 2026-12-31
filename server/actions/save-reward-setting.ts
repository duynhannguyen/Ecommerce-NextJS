"use server";

import { revalidatePath } from "next/cache";
import { MILESTONE_NAMES } from "@/lib/town/rewards";
import { RewardSettingSchema } from "@/types/reward-schema";
import { db } from "..";
import { adminAction } from "../safe-action";
import * as rewards from "../town/rewards";

const saveRewardSetting = adminAction
  .schema(RewardSettingSchema)
  .action(async ({ parsedInput }) => {
    await rewards.saveRewardSetting(db, parsedInput);
    revalidatePath("/dashboard/town");
    return { success: `Đã lưu mốc ${MILESTONE_NAMES[parsedInput.milestone]}.` };
  });

export { saveRewardSetting };
