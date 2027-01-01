import * as z from "zod";
import { MIN_ORDER } from "@/lib/pricing/quote";
import { formatPrice } from "@/lib/format-price";
import { MILESTONES } from "@/lib/town/rewards";

const whole = (name: string, min: number, max: number) =>
  z.coerce
    .number({ invalid_type_error: `${name} phải là số.` })
    .int(`${name} phải là số nguyên.`)
    .min(min, `${name} phải từ ${min.toLocaleString("vi")} trở lên.`)
    .max(max, `${name} tối đa là ${max.toLocaleString("vi")}.`);

export const RewardSettingSchema = z
  .object({
    milestone: z.enum(MILESTONES),
    active: z.boolean(),
    amount: whole("Mức giảm", 1000, 1_000_000),
    minOrder: whole("Đơn tối thiểu", 1000, 50_000_000),
    days: whole("Số ngày", 1, 365),
    monthlyLimit: whole("Số mã mỗi tháng", 1, 10_000),
  })
  // The smallest order after the discount can still be paid.
  .refine(({ amount, minOrder }) => minOrder >= amount + MIN_ORDER, {
    path: ["minOrder"],
    message: `Đơn tối thiểu phải lớn hơn mức giảm ít nhất ${formatPrice(MIN_ORDER)}.`,
  });
