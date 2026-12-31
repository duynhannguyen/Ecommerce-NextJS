import { create } from "zustand";
import {
  firstPlace,
  isPlaced,
  moveBy,
  putAt,
  putAway,
  turn,
  type Layout,
} from "@/lib/town/home";
import type { Vec2 } from "@/lib/town/shelves";
import { useMe } from "./me";

type EditState = {
  /** The room while the visitor changes it. Null: nobody does. */
  layout: Layout | null;
  selected: string | null;
  /** The part of the window that the list covers, in pixels. */
  covered: number;
};

export const useEdit = create<EditState>()(() => ({
  layout: null,
  selected: null,
  covered: 0,
}));

export function startEdit(): void {
  const { me } = useMe.getState();
  if (me) useEdit.setState({ layout: me.layout, selected: null });
}
export const stopEdit = () =>
  useEdit.setState({ layout: null, selected: null });

/** False: there is no place for that, and nothing changed. */
function change(next: (layout: Layout, id: string) => Layout | null): boolean {
  const { layout, selected } = useEdit.getState();
  if (!layout || !selected) return false;
  const changed = next(layout, selected);
  if (changed) useEdit.setState({ layout: changed });
  return changed !== null;
}

/** Chooses a thing. One from the store comes into the room. */
export function choose(id: string): boolean {
  const { layout } = useEdit.getState();
  if (!layout) return false;
  useEdit.setState({ selected: id });
  return isPlaced(layout, id) || change(firstPlace);
}
export const step = (way: Vec2) => change((l, id) => moveBy(l, id, way));
export const rotate = () => change(turn);
export const dropAt = (at: Vec2) => change((l, id) => putAt(l, id, at));
export function store(): void {
  change(putAway);
  useEdit.setState({ selected: null });
}
