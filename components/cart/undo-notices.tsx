"use client";

import { useEffect } from "react";
import { holdUndo, releaseUndo, undoRemove, useRemovals } from "@/lib/undo-remove";
import { Button } from "../ui/button";

/**
 * The "toast" of a removed line. It is inside the cart, not in the toaster:
 * the drawer is modal, so a toast outside it cannot take a click or the focus.
 */
export default function UndoNotices() {
  const removed = useRemovals((state) => state.list);
  // A button that leaves with the drawer gets no blur: count again from here.
  useEffect(
    () => () =>
      useRemovals.getState().list.forEach(({ id }) => releaseUndo(id)),
    [],
  );

  const undo = (id: number) => {
    if (!undoRemove(id)) return;
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLElement>(`[data-line="${id}"] [data-remove]`)
        ?.focus(),
    );
  };

  return (
    // Always in the page: a new live region is not read.
    <div role="status" aria-live="polite" className="w-full">
      {/* The older ones leave the screen, so that the list keeps its room. */}
      {removed.slice(-2).map(({ id, name }) => (
        <div
          key={id}
          className="mt-2 flex items-center gap-2 rounded-2xl border border-input bg-ink py-1 pl-4 pr-1 text-sm text-ink-foreground"
        >
          <span className="line-clamp-2 min-w-0 flex-1 [overflow-wrap:anywhere]">
            Đã xóa {name} khỏi giỏ.
          </span>
          <Button
            type="button"
            variant="sun"
            size="sm"
            data-undo={id}
            // The focus lands here: it says which line left.
            aria-label={`Hoàn tác xóa ${name}`}
            onClick={() => undo(id)}
            // Only for the keyboard: a focus that the script moved after a
            // click must not keep the notice.
            onFocus={(event) => {
              if (event.target.matches(":focus-visible")) holdUndo(id);
            }}
            onBlur={() => releaseUndo(id)}
          >
            Hoàn tác
          </Button>
        </div>
      ))}
    </div>
  );
}
