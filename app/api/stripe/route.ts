import { type NextRequest } from "next/server";
import Stripe from "stripe";
import { orderDeps } from "@/server/orders/deps";
import { errorKind } from "@/server/orders/log-failure";
import { settlePayment } from "@/server/orders/settle";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  const signingSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secretKey || !signingSecret) {
    console.error("Stripe webhook is not configured");
    return new Response("Webhook is not configured", { status: 500 });
  }

  const stripe = new Stripe(secretKey, { apiVersion: "2024-06-20" });
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      body,
      req.headers.get("stripe-signature") ?? "",
      signingSecret
    );
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  if (event.type === "payment_intent.succeeded") {
    const paymentIntentId = event.data.object.id;
    try {
      const settled = await settlePayment(orderDeps, paymentIntentId);
      // A retry cannot create the order, so Stripe gets a 200.
      if (!settled) {
        console.error("No order for this PaymentIntent", { paymentIntentId });
      } else if (settled.status === "awaiting_payment") {
        // Keys of another account or mode, or another amount. A 200 would end
        // the retries, and the paid order would expire.
        console.error("Could not confirm a payment", {
          orderId: settled.orderId,
        });
        return new Response("Could not confirm the payment", { status: 500 });
      }
    } catch (error) {
      console.error("Could not settle a payment", {
        paymentIntentId,
        ...errorKind(error),
      });
      // Stripe sends the event again.
      return new Response("Could not settle the payment", { status: 500 });
    }
  }

  return new Response("ok", { status: 200 });
}
