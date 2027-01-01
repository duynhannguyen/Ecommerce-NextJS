import type { BannerView } from "@/lib/banner";
import { formatPrice } from "@/lib/format-price";
import type { ProductCard } from "@/server/catalog/types";
import { CRANE_SPOTS } from "./cranes";
import { TOWN } from "./map";
import type { Vec2 } from "./shelves";
import type { TownShop } from "./shops";

/** What the visitor can use at the place where they stand. */
export type Interaction =
  | { kind: "shop"; shopKey: string; name: string }
  | { kind: "exit"; room: number }
  | { kind: "room"; room: number }
  | {
      kind: "product";
      slug: string;
      title: string;
      price: number;
      soldOut: boolean;
    }
  | { kind: "banner"; href: string; title: string }
  | { kind: "counter" }
  | { kind: "keeper" }
  | { kind: "house" }
  /** One of the cranes of the day: a number in CRANE_SPOTS. */
  | { kind: "crane"; spot: number }
  | { kind: "neighbour" }
  | { kind: "decorate" }
  | { kind: "bought" }
  | { kind: "leave-home" };

export type Spot = { at: Vec2; interaction: Interaction };

/** How far the visitor reaches. */
export const REACH = 1.4;

/** The nearest one in reach. Of two at the same distance, the first. */
export function nearest(position: Vec2, spots: Spot[]): Interaction | null {
  let best: Interaction | null = null;
  let shortest = REACH;
  for (const { at, interaction } of spots) {
    const distance = Math.hypot(at.x - position.x, at.z - position.z);
    if (distance < shortest) {
      shortest = distance;
      best = interaction;
    }
  }
  return best;
}

/** "tiệm Sách". A name that starts so already stays as it is. */
export const shopText = (name: string) =>
  /^tiệm /i.test(name) ? name : `tiệm ${name}`;

export function prompt(interaction: Interaction): string {
  switch (interaction.kind) {
    case "shop":
      return `Vào ${shopText(interaction.name)}`;
    case "exit":
      return interaction.room === 0 ? "Ra phố" : "Về phòng trước";
    case "room":
      return "Sang phòng sau";
    case "product":
      return interaction.soldOut
        ? `${interaction.title}, hết hàng`
        : `${interaction.title}, ${formatPrice(interaction.price)}`;
    case "banner":
      return interaction.title;
    case "counter":
      return "Xem giỏ hàng";
    case "keeper":
      return "Hỏi chủ tiệm";
    case "house":
      return "Vào nhà của bạn";
    case "crane":
      return "Nhặt hạc giấy";
    case "neighbour":
      return "Hỏi chuyện Thỏ Bông";
    case "decorate":
      return "Trang trí phòng";
    case "bought":
      return "Xem đồ bạn đã mua";
    case "leave-home":
      return "Ra phố";
  }
}

export const productInteraction = (
  { slug, title, price }: ProductCard,
  soldOut: boolean,
): Interaction => ({ kind: "product", slug, title, price, soldOut });

const soldOutOnPage = ({ variants }: ProductCard) =>
  variants.every(({ stock }) => stock !== null && stock <= 0);

export function streetSpots(
  shops: TownShop[],
  newest: ProductCard[],
  banner: BannerView | null,
  /** The cranes that this visitor did not find yet. */
  cranes: number[] = [],
): Spot[] {
  const spots: Spot[] = shops.map(({ key, name, plot }) => ({
    at: TOWN.plots[plot].door,
    interaction: { kind: "shop", shopKey: key, name },
  }));
  spots.push(
    { at: TOWN.counter.stand, interaction: { kind: "counter" } },
    { at: TOWN.neighbour.stand, interaction: { kind: "neighbour" } },
    { at: TOWN.house.door, interaction: { kind: "house" } },
  );
  if (banner) {
    const title = banner.title || banner.alt || "Xem tin của shop";
    spots.push({
      at: TOWN.bannerBoard.stand,
      interaction: { kind: "banner", href: banner.href, title },
    });
  }
  TOWN.newShelf.stands.forEach((at, index) => {
    const product = newest[index];
    if (!product) return;
    const interaction = productInteraction(product, soldOutOnPage(product));
    spots.push({ at, interaction });
  });
  for (const spot of cranes) {
    spots.push({ at: CRANE_SPOTS[spot], interaction: { kind: "crane", spot } });
  }
  return spots;
}
