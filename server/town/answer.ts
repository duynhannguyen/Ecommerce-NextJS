import "server-only";
import { errorKind } from "../orders/log-failure";
import { ActionError } from "../safe-action";
import { townDeps } from "./deps";
import { readTown, type Refusal } from "./profile";

const NOT_SAVED = "Chưa lưu được. Bạn thử lại nhé.";

/** The new state after a change, or the reason why there is none. */
export async function answer(
  userId: string,
  change: () => Promise<Refusal | void>,
) {
  try {
    const refused = await change();
    if (refused) return refused;
    const me = await readTown(townDeps, userId);
    return me ? { me } : { error: NOT_SAVED };
  } catch (error) {
    console.error("Town change failed", errorKind(error));
    throw new ActionError(NOT_SAVED);
  }
}

