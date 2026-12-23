import * as z from "zod";
import { isShopImage } from "./image-hosts.mjs";
import { parseVnDateTime } from "./vn-time";

export const BANNER_KINDS = ["text", "image"] as const;
export const BANNER_COLORS = ["blue", "ink", "pink", "mint", "yellow"] as const;
export type BannerKind = (typeof BANNER_KINDS)[number];
export type BannerColor = (typeof BANNER_COLORS)[number];

export const MAX_LIVE_BANNERS = 5;
export const TITLE_MAX = 40;
export const BUTTON_MAX = 20;

export const BANNER_COLOR_NAMES: Record<BannerColor, string> = {
  blue: "Xanh",
  ink: "Xanh đậm",
  pink: "Hồng",
  mint: "Bạc hà",
  yellow: "Vàng",
};

const ON_DARK = { pill: "bg-sun text-sun-foreground" };
const ON_LIGHT = { pill: "bg-ink text-ink-foreground" };

/** `pairs` are the [text, surface] tokens of the classes, for the contrast test. */
export const BANNER_STYLES: Record<
  BannerColor,
  { surface: string; pill: string; pairs: [string, string][] }
> = {
  blue: {
    surface: "bg-brand text-ink-foreground",
    ...ON_DARK,
    pairs: [["ink-foreground", "brand"], ["sun-foreground", "sun"]],
  },
  ink: {
    surface: "bg-ink text-ink-foreground",
    ...ON_DARK,
    pairs: [["ink-foreground", "ink"], ["sun-foreground", "sun"]],
  },
  pink: {
    surface: "bg-tile-pink text-ink",
    ...ON_LIGHT,
    pairs: [["ink", "tile-pink"], ["ink-foreground", "ink"]],
  },
  mint: {
    surface: "bg-tile-mint text-ink",
    ...ON_LIGHT,
    pairs: [["ink", "tile-mint"], ["ink-foreground", "ink"]],
  },
  yellow: {
    surface: "bg-tile-yellow text-ink",
    ...ON_LIGHT,
    pairs: [["ink", "tile-yellow"], ["ink-foreground", "ink"]],
  },
};

/** What the home page and the preview get of a banner. */
export type BannerView = {
  id: number;
  kind: BannerKind;
  title: string | null;
  buttonLabel: string | null;
  href: string;
  imageUrl: string;
  mobileImageUrl: string | null;
  alt: string;
  color: BannerColor;
  startsAt: string | null;
  endsAt: string | null;
};

export function bannerStatus(
  banner: { active: boolean; startsAt: Date | null; endsAt: Date | null },
  now: Date
): "live" | "scheduled" | "ended" | "off" {
  if (!banner.active) return "off";
  if (banner.endsAt && banner.endsAt <= now) return "ended";
  if (banner.startsAt && banner.startsAt > now) return "scheduled";
  return "live";
}

/** A path of this shop, or an https address. */
export function isSafeHref(href: string): boolean {
  const value = href.trim();
  // Browsers drop tabs and new lines and read "\" as "/", so "/\t/x" is "//x".
  if (/[\u0000-\u001f\u007f-\u009f\u2028\u2029\\]/.test(value)) return false;
  if (value.startsWith("/")) {
    // "/..//x" only turns into "//x" when the dots are resolved.
    return (
      !value.startsWith("//") &&
      !new URL(value, "http://n").pathname.startsWith("//")
    );
  }
  if (!/^https:\/\/[^/?#]/i.test(value)) return false;
  try {
    const { username, password } = new URL(value);
    return !username && !password;
  } catch {
    return false;
  }
}

/** Empty becomes null. null passes: the form sends what the schema gave it. */
const text = z
  .string()
  .max(500, { message: "Tối đa 500 ký tự." })
  .nullable()
  .optional()
  .transform((value) => value?.normalize("NFC").trim() || null);

const PICTURE_ERROR = "Ảnh không dùng được. Bạn tải ảnh lên lại nhé.";

/** A datetime-local text in Vietnam time. */
const time = text.refine((value) => !value || parseVnDateTime(value), {
  message: "Ngày giờ không đúng.",
});

export const BannerSchema = z
  .object({
    id: z.number().int().positive().optional(),
    kind: z.enum(BANNER_KINDS, {
      errorMap: () => ({ message: "Bạn chọn một kiểu." }),
    }),
    title: text,
    buttonLabel: text,
    href: z
      .string()
      .trim()
      .max(500, { message: "Link tối đa 500 ký tự." })
      .refine(isSafeHref, {
        message: "Link là đường dẫn trong shop (bắt đầu bằng /) hoặc https://.",
      }),
    imageUrl: z
      .string()
      .min(1, { message: "Bạn tải một ảnh lên nhé." })
      .refine((value) => !value || isShopImage(value), {
        message: PICTURE_ERROR,
      }),
    mobileImageUrl: text.refine((value) => !value || isShopImage(value), {
      message: PICTURE_ERROR,
    }),
    alt: text.refine((value) => !value || value.length <= 200, {
      message: "Mô tả ảnh tối đa 200 ký tự.",
    }),
    color: z.enum(BANNER_COLORS, {
      errorMap: () => ({ message: "Bạn chọn một màu." }),
    }),
    startsAt: time,
    endsAt: time,
  })
  // A field with a wrong value does not stop these rules, so all errors show.
  .superRefine((banner, context) => {
    const issue = (path: string, message: string) =>
      context.addIssue({ code: "custom", path: [path], message });
    if (banner.kind === "image") {
      if (!banner.alt) issue("alt", "Bạn mô tả ảnh: chữ trong ảnh là gì?");
    } else {
      if (!banner.title) issue("title", "Bạn nhập tiêu đề.");
      else if (banner.title.length > TITLE_MAX) {
        issue("title", `Tiêu đề tối đa ${TITLE_MAX} ký tự.`);
      }
      if (!banner.buttonLabel) issue("buttonLabel", "Bạn nhập chữ trên nút.");
      else if (banner.buttonLabel.length > BUTTON_MAX) {
        issue("buttonLabel", `Chữ trên nút tối đa ${BUTTON_MAX} ký tự.`);
      }
    }
    const startsAt = parseVnDateTime(banner.startsAt ?? "");
    const endsAt = parseVnDateTime(banner.endsAt ?? "");
    if (startsAt && endsAt && endsAt <= startsAt) {
      issue("endsAt", "Giờ kết thúc phải sau giờ bắt đầu.");
    }
  })
  // The fields that the kind does not use are not kept.
  .transform((banner) =>
    banner.kind === "image"
      ? { ...banner, title: null, buttonLabel: null }
      : { ...banner, mobileImageUrl: null }
  );

export const BannerIdSchema = z.object({ id: z.number().int().positive() });

export const ToggleBannerSchema = BannerIdSchema.extend({
  active: z.boolean(),
});

export const ReorderBannerSchema = BannerIdSchema.extend({
  direction: z.enum(["up", "down"]),
  /** The sequence that the admin sees. */
  seen: z.array(z.number().int().positive()).max(1000),
});
