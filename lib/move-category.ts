type Ordered = { id: number; order: number };

/**
 * Moves one row by one place and numbers all rows 0..n-1. Returns only the rows
 * to write, or null when the id is not there. The rows can arrive in any
 * sequence.
 */
export function moveCategory(
  rows: Ordered[],
  id: number,
  direction: "up" | "down"
): Ordered[] | null {
  const sorted = [...rows].sort((a, b) => a.order - b.order || a.id - b.id);
  const from = sorted.findIndex((row) => row.id === id);
  if (from < 0) return null;

  const to = from + (direction === "up" ? -1 : 1);
  if (to < 0 || to >= sorted.length) return [];
  [sorted[from], sorted[to]] = [sorted[to], sorted[from]];
  // Number all of them: equal numbers would not keep the new order.
  return sorted.flatMap((row, order) =>
    row.order === order ? [] : [{ id: row.id, order }]
  );
}
