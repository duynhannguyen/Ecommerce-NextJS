import { Stripe, loadStripe } from "@stripe/stripe-js";
let stripePromise: Promise<Stripe | null>;

const getStripe = () => {
  if (!stripePromise) {
    // Null when Stripe.js does not load, for example behind a blocker.
    stripePromise = loadStripe(process.env.NEXT_PUBLIC_PUBLISH_KEY!).catch(
      (error) => {
        console.error("Could not load Stripe.js", error);
        return null;
      }
    );
  }
  return stripePromise;
};

export default getStripe;
