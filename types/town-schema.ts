import * as z from "zod";
import { parseLook, lookText } from "@/lib/town/character";
import { CRANE_SPOTS } from "@/lib/town/cranes";
import { MILESTONES } from "@/lib/town/rewards";

const day = z.string().regex(/^\d{4}-\d\d-\d\d$/, "Ngày chưa đúng.");
const spot = z
  .number()
  .int()
  .min(0)
  .max(CRANE_SPOTS.length - 1);
const slug = z.string().min(1).max(200);

/** What a browser collected before the sign-in. The server checks it again. */
export const GuestDaySchema = z.object({
  day,
  spots: z.array(spot).max(CRANE_SPOTS.length),
  /** The product that the visitor found for the neighbour. */
  found: slug.nullable(),
});
export type GuestDay = z.infer<typeof GuestDaySchema>;

const look = z
  .string()
  .max(40)
  .refine((text) => lookText(parseLook(text)) === text, "Nhân vật chưa đúng.");

export const EnterTownSchema = z.object({
  guest: GuestDaySchema.nullable(),
  look,
});
export const CollectCraneSchema = z.object({ day, spot });
export const FinishQuestSchema = z.object({ day, slug });
export const BuyDecorationSchema = z.object({ id: z.string().max(40) });
export const ClaimRewardSchema = z.object({ milestone: z.enum(MILESTONES) });
export const SaveLookSchema = z.object({ look });
/** Only the size is checked here: cleanLayout drops what is wrong. */
export const SaveRoomSchema = z.object({
  layout: z.object({
    paint: z.string().max(40).nullable(),
    floor: z
      .array(
        z.object({
          id: z.string().max(40),
          col: z.number(),
          row: z.number(),
          turn: z.number(),
        }),
      )
      .max(50),
    wall: z
      .array(z.object({ id: z.string().max(40), slot: z.number() }))
      .max(50),
  }),
});
export const HideBoughtSchema = z.object({
  hidden: z.array(z.number().int().positive()).max(500),
});
export const ShareRoomSchema = z.object({
  on: z.boolean(),
  showName: z.boolean(),
  showBought: z.boolean(),
});
