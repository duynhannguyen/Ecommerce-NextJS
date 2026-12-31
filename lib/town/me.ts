import type { Look } from "./character";
import type { Layout } from "./home";
import type { ProductLook } from "./product-look";
import type { Reward } from "./rewards";

/** What a room shows of an order: never the price, the date or the order. */
export type BoughtThing = {
  productId: number;
  title: string;
  image: string | null;
  /** Its model, in the color that was bought. */
  look: ProductLook;
};

export type Share = {
  /** The last part of the link. Null: only the owner sees the room. */
  code: string | null;
  showName: boolean;
  showBought: boolean;
};

/** What the browser knows of a signed-in visitor. */
export type TownMe = {
  /** The Vietnam day that `spots` and `questDone` belong to. */
  day: string;
  cranes: number;
  /** The cranes of the day that this visitor has. */
  spots: number[];
  questDone: boolean;
  /** Ids of decorations. */
  owned: string[];
  layout: Layout;
  look: Look | null;
  bought: BoughtThing[];
  rewards: Reward[];
  share: Share;
};
