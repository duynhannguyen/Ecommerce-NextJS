import "server-only";
import Stripe from "stripe";

/** The only Stripe calls that orders need. Tests replace it with a fake. */
export interface StripePort {
  create(input: {
    amount: number;
    orderId: number;
  }): Promise<{ id: string; clientSecret: string }>;
  get(id: string): Promise<{
    id: string;
    status: string;
    amount: number;
    orderId: number | null;
    clientSecret: string | null;
    receiptUrl: string | null;
  }>;
  cancel(id: string): Promise<"canceled" | "succeeded" | "processing">;
}

let client: Stripe | undefined;

// Created on first use: the key is not there while Next.js builds.
function stripe() {
  client ??= new Stripe(process.env.STRIPE_SECRET_KEY!, {
    apiVersion: "2024-06-20",
    // Also retries the conflict of two calls with one idempotency key.
    maxNetworkRetries: 2,
  });
  return client;
}

export const stripePort: StripePort = {
  async create({ amount, orderId }) {
    const intent = await stripe().paymentIntents.create(
      {
        amount,
        currency: "vnd",
        automatic_payment_methods: { enabled: true },
        metadata: { orderId: String(orderId) },
      },
      { idempotencyKey: `order-${orderId}` }
    );
    return { id: intent.id, clientSecret: intent.client_secret! };
  },

  async get(id) {
    const intent = await stripe().paymentIntents.retrieve(id, {
      expand: ["latest_charge"],
    });
    const charge = intent.latest_charge as Stripe.Charge | null;
    return {
      id: intent.id,
      status: intent.status,
      amount: intent.amount,
      orderId: Number(intent.metadata.orderId) || null,
      clientSecret: intent.client_secret,
      receiptUrl: charge?.receipt_url ?? null,
    };
  },

  async cancel(id) {
    try {
      await stripe().paymentIntents.cancel(id);
      return "canceled";
    } catch (error) {
      // Stripe refuses to cancel in some states. The status says which one.
      const { status } = await stripe().paymentIntents.retrieve(id);
      if (
        status === "canceled" ||
        status === "succeeded" ||
        status === "processing"
      ) {
        return status;
      }
      throw error;
    }
  },
};
