"use server";
import { PaymentIntentSchema } from "@/types/payment-intent-schema";
import { createSafeActionClient } from "next-safe-action";
import Stripe from "stripe";
import { auth } from "../auth";

const action = createSafeActionClient();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

const createPaymentIntent = action
  .schema(PaymentIntentSchema)
  .action(async ({ parsedInput: { amount, currency, discountCodeId } }) => {
    const user = await auth();

    if (!user) {
      return { error: "Please login to continue" };
    }

    if (!amount) {
      return { error: "No product to checkout" };
    }
    try {
      const paymentIntent = await stripe.paymentIntents.create({
        amount,
        currency,
        automatic_payment_methods: {
          enabled: true,
        },
        metadata: {
          discountCodeId: discountCodeId || null,
        },
      });
      return {
        success: {
          paymentIntentId: paymentIntent.id,
          clientSecret: paymentIntent.client_secret,
          user: user.user.email,
        },
      };
    } catch (error) {
      console.log("error", error);
      return { error: "Something went wrong, Please try again " };
    }
  });

// Not "export const": Next.js 14 then makes the handler below it a public
// endpoint of its own, which skips the schema and the permission check.
export { createPaymentIntent };
