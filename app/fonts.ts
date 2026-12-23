import { Baloo_2, Be_Vietnam_Pro } from "next/font/google";

/** Headings and prices. A variable font: one file for each subset. */
export const displayFont = Baloo_2({
  subsets: ["latin", "vietnamese"],
  display: "swap",
  variable: "--font-display",
});

/** All other text. Two weights only, because each weight is one more file. */
export const bodyFont = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "600"],
  display: "swap",
  variable: "--font-body",
});
