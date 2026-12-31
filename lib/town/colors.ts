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
  plank: "#e8bd89",
  catFur: "#8f9bbf",
  bearFur: "#b07d52",
  capybaraFur: "#b98a5e",
  capybaraNose: "#8a6240",
  metal: "#c9d1e0",
  /** Dark plastic. */
  case: "#2c3553",
  /** A little light for black paper. */
  haze: "#56608a",
  /** A lit window. */
  glow: "#ffe2a0",
} as const;

/** From the token of a category to its paper. */
export const CATEGORY_PAPER = {
  butter: TOWN_COLORS.butter,
  pink: TOWN_COLORS.pink,
  mint: TOWN_COLORS.mint,
  sky: TOWN_COLORS.sky,
  yellow: TOWN_COLORS.sun,
} as const;

/** The sky and the lamps of each time of the day. */
export const TOWN_LIGHT = {
  day: { sky: "#c5e2ff", above: "#ffffff", below: "#dff0e4", sun: "#fff3d6" },
  night: { sky: "#0e1638", above: "#8fa2ff", below: "#1b2550", sun: "#a9b9ff" },
  indoors: { above: "#ffffff", below: "#fff1d6" },
  lantern: "#ffc56b",
} as const;
