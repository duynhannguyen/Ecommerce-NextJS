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
  plankLight: "#efcb9b",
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

  // The land around the shops.
  grass: "#8ccf63",
  grassDeep: "#5fae4f",
  hill: "#79c25a",
  treeLight: "#9ad65c",
  tree: "#55a950",
  treeDeep: "#2f8256",
  trunk: "#8a5a3c",
  soil: "#6b4a36",
  stone: "#e9dfcb",
  stoneWarm: "#e5c9a2",
  stoneCool: "#d3d6d4",
  stoneDark: "#a79d90",
  grout: "#8f8678",
  timber: "#7a4b32",
  timberDark: "#53362a",
  plaster: "#fff4de",
  straw: "#eccb85",
  clay: "#c9653f",
  clayDark: "#a44e31",
  red: "#e2483a",
  redDark: "#b8332b",
  tile: "#3f6fe0",
  tileDark: "#2b53b4",
  glass: "#a9dcec",
  glassLight: "#e2f6fb",
  skin: "#ffd9b8",
  hair: "#5a3826",
  blush: "#ff9f8f",
  eye: "#231f2e",
} as const;

/** From the token of a category to its paper. */
export const CATEGORY_PAPER = {
  butter: TOWN_COLORS.butter,
  pink: TOWN_COLORS.pink,
  mint: TOWN_COLORS.mint,
  sky: TOWN_COLORS.sky,
  yellow: TOWN_COLORS.sun,
} as const;

/** The sky, the sun and the lamps of each time of the day. */
export const TOWN_LIGHT = {
  day: {
    /** From the horizon up. The haze is also the air far away. */
    haze: "#d6eefb",
    middle: "#8ccdf3",
    top: "#3c93df",
    disc: "#fff0c4",
    cloud: "#ffffff",
    above: "#dcefff",
    below: "#d9bf98",
    sky: 2.1,
    sun: "#ffedcb",
    beam: 3,
    stars: 0,
  },
  night: {
    haze: "#33407c",
    middle: "#232e66",
    top: "#0e1540",
    disc: "#d5deff",
    cloud: "#4b5a9a",
    above: "#8b9cf0",
    below: "#54476e",
    sky: 1.5,
    sun: "#b3c4ff",
    beam: 1,
    stars: 1,
  },
  indoors: { above: "#fffaf0", below: "#e2c39c" },
  lantern: "#ffbe6e",
  halo: "#ffb35c",
} as const;
