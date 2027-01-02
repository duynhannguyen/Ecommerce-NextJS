import * as z from "zod";
import { parseVnDateTime } from "./vn-time";

export const MAX_SALE_ITEMS = 50;
export const SALE_NAME_MAX = 60;

export type SaleStatus = "upcoming" | "running" | "ended" | "off";

/** A sale runs in [startsAt, endsAt). The server clock decides. */
export function saleStatus(
  sale: { active: boolean; startsAt: Date; endsAt: Date },
  now: Date
): SaleStatus {
  if (!sale.active) return "off";
  if (sale.endsAt <= now) return "ended";
  if (sale.startsAt > now) return "upcoming";
  return "running";
}

export const SALE_STATUS_NAMES: Record<SaleStatus, string> = {
  upcoming: "Sắp chạy",
  running: "Đang chạy",
  ended: "Đã kết thúc",
  off: "Đã tắt",
};

/** The flash sale price of one product, as the storefront and the quote see it. */
export type SaleOffer = {
  itemId: number;
  saleId: number;
  salePrice: number;
  /** null: no limit. */
  slots: number | null;
  /** null: no limit. Never below 0. */
  remaining: number | null;
  startsAt: string;
  endsAt: string;
};

/**
 * The offer that sets the price now, or null. It runs now, it has slots left,
 * and it is below the list price (the admin may have lowered that price since).
 */
export function activeOffer(
  offers: SaleOffer[],
  listPrice: number,
  now: Date
): SaleOffer | null {
  const time = now.getTime();
  const live = offers.filter(
    (offer) =>
      Date.parse(offer.startsAt) <= time &&
      time < Date.parse(offer.endsAt) &&
      (offer.remaining === null || offer.remaining > 0) &&
      offer.salePrice > 0 &&
      offer.salePrice < listPrice
  );
  if (live.length === 0) return null;
  return live.reduce((best, offer) =>
    offer.salePrice < best.salePrice ? offer : best
  );
}

/** Whole percent, rounded down: "-21%" never promises more than the price gives. */
export function percentOff(listPrice: number, salePrice: number): number {
  if (listPrice <= 0 || salePrice >= listPrice) return 0;
  return Math.floor(((listPrice - salePrice) * 100) / listPrice);
}

const time = z
  .string({ required_error: "Bạn nhập ngày giờ." })
  .refine((value) => parseVnDateTime(value) !== null, {
    message: "Ngày giờ không đúng.",
  })
  .transform((value) => parseVnDateTime(value) as Date);

const ItemSchema = z.object({
  productId: z.number().int().positive(),
  salePrice: z
    .number({ invalid_type_error: "Bạn nhập giá sale." })
    .int({ message: "Giá sale là số nguyên." })
    .positive({ message: "Giá sale phải lớn hơn 0." })
    .max(99_999_999, { message: "Giá sale quá lớn." }),
  slots: z
    .number()
    .int({ message: "Số suất là số nguyên." })
    .positive({ message: "Số suất phải lớn hơn 0." })
    .max(1_000_000, { message: "Số suất quá lớn." })
    .nullable(),
});

export const FlashSaleSchema = z
  .object({
    id: z.number().int().positive().optional(),
    name: z
      .string()
      .transform((value) => value.normalize("NFC").trim())
      .refine((value) => value.length > 0, { message: "Bạn nhập tên đợt." })
      .refine((value) => value.length <= SALE_NAME_MAX, {
        message: `Tên tối đa ${SALE_NAME_MAX} ký tự.`,
      }),
    startsAt: time,
    endsAt: time,
    items: z
      .array(ItemSchema)
      .min(1, { message: "Bạn chọn ít nhất một sản phẩm." })
      .max(MAX_SALE_ITEMS, {
        message: `Một đợt có tối đa ${MAX_SALE_ITEMS} sản phẩm.`,
      }),
  })
  .superRefine((sale, context) => {
    if (sale.endsAt <= sale.startsAt) {
      context.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "Giờ kết thúc phải sau giờ bắt đầu.",
      });
    }
    const seen = new Set<number>();
    sale.items.forEach((item, index) => {
      if (seen.has(item.productId)) {
        context.addIssue({
          code: "custom",
          path: ["items", index, "productId"],
          message: "Sản phẩm này đã có trong đợt.",
        });
      }
      seen.add(item.productId);
    });
  });

export type FlashSaleInput = z.output<typeof FlashSaleSchema>;

export const FlashSaleIdSchema = z.object({ id: z.number().int().positive() });

export const ToggleFlashSaleSchema = FlashSaleIdSchema.extend({
  active: z.boolean(),
});
