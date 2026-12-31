/** The paper of the town. The first group is the same as in app/globals.css. */
export const TOWN_COLORS = {
  blue: "#2453e6",
  sun: "#ffd640",
  ink: "#17255a",
  pink: "#ffc4d3",
  mint: "#bdeed4",
  sky: "#c5e2ff",
  butter: "#ffe9a3",
  blueLight: "#93adff",
  white: "#ffffff",

  // Only in the town.
  paper: "#fff8e8",
  page: "#f3e7c8",
  line: "#d9c79c",
  rose: "#f08aa5",
  leaf: "#6fc79b",
  leafDark: "#4fa97e",
  wood: "#e2b27a",
  orange: "#f28c4b",
} as const;

/** From the token of a category to its paper. */
export const CATEGORY_PAPER = {
  butter: TOWN_COLORS.butter,
  pink: TOWN_COLORS.pink,
  mint: TOWN_COLORS.mint,
  sky: TOWN_COLORS.sky,
  yellow: TOWN_COLORS.sun,
} as const;
