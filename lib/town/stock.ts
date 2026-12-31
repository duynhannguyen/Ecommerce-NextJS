import { stockView } from "@/lib/stock";
import type { ProductCard } from "@/server/catalog/types";
import { productInteraction, type Spot } from "./interactions";
import type { Room } from "./shelves";

/** The stock of variants, by id. An id that is not there is not known. */
export type LiveStock = Record<string, number | null>;

/** What one request to /api/stock accepts. */
const BATCH = 50;

export function stockBatches(ids: number[], size = BATCH): number[][] {
  const unique = Array.from(new Set(ids));
  return Array.from({ length: Math.ceil(unique.length / size) }, (_, i) =>
    unique.slice(i * size, (i + 1) * size),
  );
}

export const isSoldOut = ({ variants }: ProductCard, live: LiveStock) =>
  variants.every(({ id, stock }) => {
    const now = id in live ? live[id] : stock;
    return stockView(now).level === "out";
  });

export function roomSpots(room: Room, live: LiveStock): Spot[] {
  const spots: Spot[] = room.slots.map(({ product, stand }) => ({
    at: stand,
    interaction: productInteraction(product, isSoldOut(product, live)),
  }));
  spots.push(
    // In front of the keeper, on the side of the room.
    {
      at: { x: room.keeper.x, z: room.keeper.z - 1 },
      interaction: { kind: "keeper" },
    },
    { at: room.exit, interaction: { kind: "exit", room: room.index } },
  );
  if (room.next) {
    spots.push({
      at: room.next,
      interaction: { kind: "room", room: room.index + 1 },
    });
  }
  return spots;
}
