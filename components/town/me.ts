import { toast } from "sonner";
import { create } from "zustand";
import { lookText, type Look } from "@/lib/town/character";
import { CRANES_A_DAY, dailyCranes, QUEST_CRANES } from "@/lib/town/cranes";
import { vnDay } from "@/lib/town/day";
import { decoration } from "@/lib/town/decorations";
import type { Layout } from "@/lib/town/home";
import type { TownMe } from "@/lib/town/me";
import { enterTown } from "@/server/actions/enter-town";
import {
  buyDecoration,
  collectCrane,
  finishQuest,
  saveLook,
  saveRoom,
} from "@/server/actions/town";
import { useTown } from "./store";

/** What this browser did today. For an account the server knows it too. */
export type LocalDay = {
  day: string;
  spots: number[];
  /** The product that a guest found for the neighbour. */
  found: string | null;
  /** The neighbour told what they look for. */
  accepted: boolean;
};

const DAY_KEY = "town-day";
/** This browser has a study room: the next visit starts there. */
const HOME_KEY = "town-home";
const OFFLINE = "Chưa lưu được. Bạn kiểm tra mạng rồi thử lại nhé.";

const newDay = (): LocalDay => ({
  day: vnDay(new Date()),
  spots: [],
  found: null,
  accepted: false,
});

function savedDay(): LocalDay {
  const fresh = newDay();
  try {
    const saved = JSON.parse(localStorage.getItem(DAY_KEY) ?? "null");
    if (saved?.day !== fresh.day) return fresh;
    const cranes = dailyCranes(fresh.day);
    return {
      day: fresh.day,
      spots: cranes.filter((spot) => saved.spots?.includes?.(spot)),
      found: typeof saved.found === "string" ? saved.found : null,
      accepted: saved.accepted === true,
    };
  } catch {
    return fresh;
  }
}

const remember = (key: string, value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Blocked storage: it lasts for this visit.
  }
};

export const hasHome = () => {
  try {
    return localStorage.getItem(HOME_KEY) === "1";
  } catch {
    return false;
  }
};

type MeState = {
  /** Null: a guest. Undefined: not known yet, or the server did not answer. */
  me: TownMe | null | undefined;
  local: LocalDay;
  /** A change is on its way: a second press must wait. */
  busy: boolean;
};

export const useMe = create<MeState>()(() => ({
  me: undefined,
  local: newDay(),
  busy: false,
}));

const setLocal = (change: Partial<LocalDay>) => {
  const local = { ...useMe.getState().local, ...change };
  useMe.setState({ local });
  remember(DAY_KEY, JSON.stringify(local));
};

/** The day that the scene shows. */
export const dayOf = ({ me, local }: MeState) => me?.day ?? local.day;
export const spotsOf = ({ me, local }: MeState) => me?.spots ?? local.spots;
export const questDone = ({ me, local }: MeState) =>
  me ? me.questDone : local.found !== null;
export const cranesOf = ({ me, local }: MeState) =>
  me
    ? me.cranes
    : local.spots.length + (local.found === null ? 0 : QUEST_CRANES);

type Answer =
  | {
      data?: { me?: TownMe | null; error?: string; stale?: boolean };
      serverError?: string;
      validationErrors?: unknown;
    }
  | undefined;

/** Sends one change. The screen changes only when the server saved it. */
export async function send(call: () => Promise<Answer>): Promise<boolean> {
  if (useMe.getState().busy) return false;
  useMe.setState({ busy: true });
  let answer: Answer;
  try {
    answer = await call();
  } catch {
    // No network: the same as no answer.
  }
  useMe.setState({ busy: false });
  if (answer?.data?.me) {
    useMe.setState({ me: answer.data.me });
    return true;
  }
  // The clock of this browser can be behind the server.
  if (answer?.data?.stale) void enter();
  toast.error(answer?.data?.error ?? answer?.serverError ?? OFFLINE);
  return false;
}

let entering: Promise<void> | undefined;

/**
 * Asks who the visitor is, and gives the server what a guest did today. Call it
 * at each entry: the visitor can come back from the sign-in.
 */
export const enter = (): Promise<void> =>
  (entering ??= askWho().finally(() => (entering = undefined)));

async function askWho(): Promise<void> {
  const local = savedDay();
  useMe.setState({ local });
  const { spots, found, day } = local;
  let answer: Answer;
  try {
    answer = await enterTown({
      guest: spots.length > 0 || found ? { day, spots, found } : null,
      look: lookText(useTown.getState().look),
    });
  } catch {
    // The town works without an account. What happens now stays here.
  }
  const me = answer?.data?.me;
  if (me === undefined) return;
  useMe.setState({ me });
  remember(HOME_KEY, me ? "1" : null);
  if (!me) return;
  if (me.look) useTown.getState().setLook(me.look);
  // Picked up while the answer was on its way.
  const { local: latest } = useMe.getState();
  const late = latest.spots.filter((spot) => !spots.includes(spot));
  setLocal({ spots: [], found: null });
  for (const spot of late) await pick(spot);
  if (latest.found && !found) await foundIt(latest.found);
}

/**
 * After midnight there are new cranes and a new quest. True when the day just
 * changed: what the visitor pressed belongs to the old one. Without a network
 * the next call asks the server again.
 */
export function checkDay(): boolean {
  const { local, me } = useMe.getState();
  const today = vnDay(new Date());
  if (me && me.day !== today) void enter();
  if (local.day === today) return false;
  setLocal(newDay());
  return true;
}

const NEW_DAY = "Sang ngày mới rồi. Phố có hạc và nhiệm vụ mới.";
const SIGN_IN_HINT = "Đăng nhập trong hôm nay để giữ hạc nhé.";

export async function pick(spot: number): Promise<void> {
  if (checkDay()) {
    toast(NEW_DAY);
    return;
  }
  const { me, local } = useMe.getState();
  if (spotsOf(useMe.getState()).includes(spot)) return;
  if (me) {
    if (!(await send(() => collectCrane({ day: me.day, spot })))) return;
  } else {
    setLocal({ spots: [...local.spots, spot] });
  }
  const left = CRANES_A_DAY - spotsOf(useMe.getState()).length;
  const text =
    left > 0
      ? `Nhặt được 1 hạc. Hôm nay còn ${left} con.`
      : "Bạn nhặt hết hạc hôm nay rồi. Mai có 5 con mới.";
  const first = me === null && local.spots.length === 0;
  toast.success(text, first ? { description: SIGN_IN_HINT } : undefined);
}

export const acceptQuest = () => setLocal({ accepted: true });

/** The visitor shows the right product. True when it counts. */
export async function foundIt(slug: string): Promise<boolean> {
  if (checkDay()) {
    toast(NEW_DAY);
    return false;
  }
  const { me } = useMe.getState();
  if (questDone(useMe.getState())) return true;
  if (me) {
    if (!(await send(() => finishQuest({ day: me.day, slug })))) return false;
  } else {
    setLocal({ found: slug });
  }
  toast.success(
    `Thỏ Bông cảm ơn bạn và tặng ${QUEST_CRANES} hạc.`,
    me === null ? { description: SIGN_IN_HINT } : undefined,
  );
  return true;
}

export async function buy(id: string): Promise<void> {
  if (await send(() => buyDecoration({ id }))) {
    toast.success(
      `Đã đổi ${decoration(id)?.name}. Bấm Trang trí để đặt vào phòng.`,
    );
  }
}

export const keepRoom = (layout: Layout) => send(() => saveRoom({ layout }));

let lookTimer: ReturnType<typeof setTimeout> | undefined;
/** The account remembers the look too. When that fails, this browser does. */
export function chooseLook(look: Look): void {
  useTown.getState().setLook(look);
  if (!useMe.getState().me) return;
  clearTimeout(lookTimer);
  lookTimer = setTimeout(() => {
    saveLook({ look: lookText(look) }).catch(() => {});
  }, 800);
}
