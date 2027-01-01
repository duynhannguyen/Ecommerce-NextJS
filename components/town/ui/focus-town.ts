export const TOWN_VIEW_ID = "town-view";

/** Back to the 3D view, so that the keys walk again. */
export const focusTown = () =>
  document.getElementById(TOWN_VIEW_ID)?.focus({ preventScroll: true });
