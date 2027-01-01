"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/format-price";
import {
  MILESTONE_NAMES,
  MILESTONE_TASKS_LABEL,
  type Reward,
} from "@/lib/town/rewards";
import { claimReward } from "@/server/actions/town";
import { send, useMe } from "../me";
import { useTown } from "../store";
import { keepFocus } from "./keep-focus";
import TownDialog from "./town-dialog";

const NOTHING: Reward[] = [];
const lastDay = (iso: string) =>
  new Date(iso).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });

function Card({ reward }: { reward: Reward }) {
  const busy = useMe((state) => state.busy);
  const { milestone, state, code, amount, minOrder, days } = reward;
  const { amount: off, minOrder: from } = code ?? { amount, minOrder };
  return (
    <li className="space-y-2 rounded-tile bg-secondary p-4 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <h3 className="font-display text-base font-bold">
        {MILESTONE_NAMES[milestone]}
      </h3>
      {state === "used" ? (
        <p>Bạn đã dùng quà này, hoặc mã đã hết hạn.</p>
      ) : (
        <p>
          Giảm {formatPrice(off)} cho đơn từ {formatPrice(from)}.
        </p>
      )}
      {state === "open" && <p>{MILESTONE_TASKS_LABEL[milestone]}</p>}
      {state === "ready" && (
        <>
          <p>Mã dùng một lần, trong {days} ngày từ lúc nhận.</p>
          <Button
            type="button"
            variant="sun"
            aria-disabled={busy}
            onClick={({ currentTarget }) =>
              keepFocus(currentTarget, async () => {
                if (await send(() => claimReward({ milestone }))) {
                  toast.success("Bạn đã nhận mã.");
                }
              })
            }
          >
            Nhận mã
          </Button>
        </>
      )}
      {code && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <code className="rounded-md bg-background px-3 py-2 font-mono text-base font-bold">
              {code.code}
            </code>
            <Button
              type="button"
              variant="outline"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(code.code);
                  toast.success("Đã chép mã.");
                } catch {
                  toast.error("Chưa chép được. Bạn chọn mã rồi chép nhé.");
                }
              }}
            >
              Chép mã
            </Button>
          </div>
          <p>
            Dùng tới ngày {lastDay(code.expiresAt)}. Mã cũng có sẵn ở trang
            thanh toán.
          </p>
        </div>
      )}
    </li>
  );
}

/** The codes for the milestones. The server decides who gets one. */
export default function RewardPanel() {
  const open = useTown((state) => state.open);
  const rewards = useMe((state) => state.me?.rewards ?? NOTHING);
  return (
    <TownDialog
      title="Quà tặng của bạn"
      description="Chơi trong phố, nhận mã giảm giá cho đơn hàng thật."
      onClose={() => open(null)}
    >
      <ul className="space-y-3">
        {rewards.map((reward) => (
          <Card key={reward.milestone} reward={reward} />
        ))}
      </ul>
    </TownDialog>
  );
}
