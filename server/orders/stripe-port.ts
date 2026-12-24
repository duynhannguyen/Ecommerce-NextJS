import "server-only";
import Stripe from "stripe";

/** The only Stripe calls that orders need. Tests replace it with a fake. */
export interface StripePort {
  create(input: {
    amount: number;
    orderId: number;
    idempotencyKey: string;
  }): Promise<{ id: string; clientSecret: string }>;
  /**
   * Apart from create: that call must get the same parameters for one
   * idempotency key, and the email of a customer can change.
   */
  setReceiptEmail(id: string, email: string): Promise<void>;
  /** Null if Stripe has no such PaymentIntent, as after a change of keys. */
  get(id: string): Promise<{
    id: string;
    status: string;
    amount: number;
    orderId: number | null;
    clientSecret: string | null;
    receiptUrl: string | null;
  } | null>;
  /** "canceled" also for a PaymentIntent that Stripe does not have. */
  cancel(id: string): Promise<"canceled" | "succeeded" | "processing">;
}

let client: Stripe | undefined;

// Created on first use: the key is not there while Next.js builds.
function stripe() {
  client ??= new Stripe(process.env.STRIPE_SECRET_KEY!, {
    apiVersion: "2024-06-20",
    // Also retries the conflict of two calls with one idempotency key.
    maxNetworkRetries: 2,
    timeout: 8000,
  });
  return client;
}

/** Logged, because a wrong key also makes every PaymentIntent missing. */
function isMissing(error: unknown, paymentIntentId: string): boolean {
  if ((error as { code?: string }).code !== "resource_missing") return false;
  console.error("Stripe has no such PaymentIntent", { paymentIntentId });
  return true;
}

export const stripePort: StripePort = {
  async create({ amount, orderId, idempotencyKey }) {
    const intent = await stripe().paymentIntents.create(
      {
        amount,
        currency: "vnd",
        automatic_payment_methods: { enabled: true },
        metadata: { orderId: String(orderId) },
      },
      { idempotencyKey }
    );
    return { id: intent.id, clientSecret: intent.client_secret! };
  },

  async setReceiptEmail(id, email) {
    // The customer waits for this and can pay without it: one short try.
    await stripe().paymentIntents.update(
      id,
      { receipt_email: email },
      { timeout: 3000, maxNetworkRetries: 0 }
    );
  },

  async get(id) {
    let intent: Stripe.PaymentIntent;
    try {
      intent = await stripe().paymentIntents.retrieve(id, {
        expand: ["latest_charge"],
      });
    } catch (error) {
      if (isMissing(error, id)) return null;
      throw error;
    }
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
      if (isMissing(error, id)) return "canceled";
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
