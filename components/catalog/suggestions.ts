// The logic of the search box that needs no DOM.

export const SEARCH_FAILED = "Chưa tìm được. Bạn thử lại nhé.";

/** The answer to one term. `items` is null if the search failed. */
export type Answer<T> = { term: string; items: T[] | null };

/** The option after an arrow key, around the end of the list. -1: none. */
export function nextActive(index: number, step: 1 | -1, count: number): number {
  if (count === 0) return -1;
  if (index < 0) return step > 0 ? 0 : count - 1;
  return (index + step + count) % count;
}

/**
 * What the box shows for the typed term and the last answer. The list of an
 * older term stays until the new answer arrives, so it does not flash. It is
 * not `fresh`: the keys must not open one of its items.
 */
export function showSuggestions<T>(
  open: boolean,
  term: string,
  answer: Answer<T> | null,
): { items: T[]; fresh: boolean; status: string } {
  const nothing = { items: [], fresh: false, status: "" };
  if (!open || !term || !answer) return nothing;
  const fresh = answer.term === term;
  const { items } = answer;
  if (!items) return fresh ? { items: [], fresh, status: SEARCH_FAILED } : nothing;
  const status = items.length
    ? `Có ${items.length} gợi ý.`
    : "Không có gợi ý nào.";
  return { items, fresh, status };
}
