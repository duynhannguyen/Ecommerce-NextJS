"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatPrice } from "@/lib/format-price";
import { GENERIC_ERROR } from "@/lib/generic-error";
import { MILESTONE_NAMES, MILESTONE_TASKS_LABEL } from "@/lib/town/rewards";
import { saveRewardSetting } from "@/server/actions/save-reward-setting";
import type { RewardReport } from "@/server/town/rewards";
import { RewardSettingSchema } from "@/types/reward-schema";

const FIELDS = [
  { name: "amount", label: "Mức giảm (₫)" },
  { name: "minOrder", label: "Đơn tối thiểu (₫)" },
  { name: "days", label: "Dùng trong (ngày)" },
  { name: "monthlyLimit", label: "Số mã mỗi tháng" },
] as const;

function RewardForm({ reward }: { reward: RewardReport }) {
  const { milestone, month, total, used } = reward;
  const [active, setActive] = useState(reward.active);
  const [values, setValues] = useState({
    amount: String(reward.amount),
    minOrder: String(reward.minOrder),
    days: String(reward.days),
    monthlyLimit: String(reward.monthlyLimit),
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const id = (name: string) => `${milestone}-${name}`;
  const most = Number(values.amount) * Number(values.monthlyLimit);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    const input = RewardSettingSchema.safeParse({
      milestone,
      active,
      ...values,
    });
    if (!input.success) {
      setErrors(
        Object.fromEntries(
          input.error.issues.map((issue) => [issue.path[0], issue.message]),
        ),
      );
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      const answer = await saveRewardSetting(input.data);
      if (answer?.data?.success) toast.success(answer.data.success);
      else toast.error(answer?.serverError ?? GENERIC_ERROR);
    } catch {
      toast.error(GENERIC_ERROR);
    }
    setSaving(false);
  }

  return (
    <form
      noValidate
      onSubmit={save}
      aria-labelledby={id("title")}
      className="space-y-4 rounded-lg border p-4"
    >
      <div>
        <h3 id={id("title")} className="font-semibold">
          {MILESTONE_NAMES[milestone]}
        </h3>
        <p className="text-sm text-muted-foreground">
          {MILESTONE_TASKS_LABEL[milestone]}
        </p>
      </div>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold">
        <input
          type="checkbox"
          className="h-5 w-5 accent-current"
          checked={active}
          onChange={({ target }) => setActive(target.checked)}
        />
        Đang phát mã
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        {FIELDS.map(({ name, label }) => (
          <div key={name} className="space-y-1">
            <Label htmlFor={id(name)}>{label}</Label>
            <Input
              id={id(name)}
              inputMode="numeric"
              value={values[name]}
              aria-invalid={!!errors[name]}
              aria-describedby={errors[name] ? id(`${name}-error`) : undefined}
              onChange={({ target }) =>
                setValues({ ...values, [name]: target.value })
              }
            />
            {errors[name] && (
              <p id={id(`${name}-error`)} className="text-sm text-destructive">
                {errors[name]}
              </p>
            )}
          </div>
        ))}
      </div>
      <p className="text-sm">
        {Number.isSafeInteger(most) && most > 0
          ? `Shop giảm tối đa ${formatPrice(most)} mỗi tháng cho mốc này.`
          : "Nhập số để xem mức giảm tối đa mỗi tháng."}
      </p>
      <p className="text-sm text-muted-foreground">
        Đã phát {month} mã tháng này, {total} mã tất cả. Khách đã dùng {used}{" "}
        mã.
      </p>
      <Button type="submit" aria-disabled={saving}>
        {saving ? "Đang lưu…" : "Lưu"}
      </Button>
    </form>
  );
}

/** What the milestones of the town give, and how much it costs the shop. */
export default function RewardSettings({
  rewards,
}: {
  rewards: RewardReport[];
}) {
  return (
    <section aria-labelledby="rewards-title" className="space-y-3 pt-4">
      <div>
        <h2 id="rewards-title" className="text-xl font-bold">
          Mã thưởng trong phố
        </h2>
        <p className="text-sm text-muted-foreground">
          Mỗi khách nhận mỗi mốc một lần. Thay đổi chỉ áp dụng cho mã phát sau
          đó.
        </p>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        {rewards.map((reward) => (
          <RewardForm key={reward.milestone} reward={reward} />
        ))}
      </div>
    </section>
  );
}
