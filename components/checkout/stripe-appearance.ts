import type { Appearance, StripeElementsOptions } from "@stripe/stripe-js";

/** The form of Stripe is in its own frame: it loads the font of the shop. */
export const STRIPE_FONTS: StripeElementsOptions["fonts"] = [
  {
    cssSrc:
      "https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;600&display=swap",
  },
];

/**
 * The colors of the shop. `token` reads a CSS variable of globals.css, such as
 * "225.5 79.5% 52.2%"; Stripe wants the form with commas.
 */
export function stripeAppearance(
  dark: boolean,
  token: (name: string) => string,
): Appearance {
  const color = (name: string) => {
    const parts = token(name).trim().split(/\s+/);
    return parts.length === 3 ? `hsl(${parts.join(", ")})` : undefined;
  };
  const variables = {
    colorPrimary: color("--primary"),
    colorBackground: color("--card"),
    colorText: color("--foreground"),
    colorTextSecondary: color("--muted-foreground"),
    colorDanger: color("--destructive"),
    fontFamily: '"Be Vietnam Pro", system-ui, sans-serif',
    borderRadius: "10px",
  };
  return {
    theme: dark ? "night" : "stripe",
    // A variable that could not be read keeps the color of the theme.
    variables: Object.fromEntries(
      Object.entries(variables).filter(([, value]) => value),
    ),
  };
}
