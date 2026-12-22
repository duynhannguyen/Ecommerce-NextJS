import type { StripePort } from "@/server/orders/stripe-port";

type Intent = Awaited<ReturnType<StripePort["get"]>>;
type Method = "create" | "get" | "cancel";

/**
 * In-memory Stripe. It remembers the status of every PaymentIntent. Hooks run
 * once, during a call, to put another request between two steps of the code
 * under test.
 */
export function fakeStripe() {
  const intents = new Map<string, Intent>();
  const hooks: Partial<Record<Method, () => unknown>> = {};
  const failures: Partial<Record<Method, boolean>> = {};

  /** One hook and one failure per arming. */
  async function enter(method: Method) {
    const hook = hooks[method];
    delete hooks[method];
    await hook?.();
    if (failures[method]) {
      delete failures[method];
      throw new Error(`Stripe ${method} failed`);
    }
  }

  function find(id: string) {
    const intent = intents.get(id);
    if (!intent) throw new Error(`No such PaymentIntent: ${id}`);
    return intent;
  }

  const port: StripePort = {
    async create({ amount, orderId }) {
      // Like the idempotency key: one order has one PaymentIntent.
      const id = `pi_${orderId}`;
      const existing = intents.get(id);
      if (existing && existing.amount !== amount) {
        throw new Error("Idempotency key reused with another amount");
      }
      if (!existing) {
        intents.set(id, {
          id,
          status: "requires_payment_method",
          amount,
          orderId,
          clientSecret: `${id}_secret`,
          receiptUrl: null,
        });
      }
      await enter("create");
      return { id, clientSecret: `${id}_secret` };
    },
    async get(id) {
      await enter("get");
      return { ...find(id) };
    },
    async cancel(id) {
      await enter("cancel");
      const intent = find(id);
      if (intent.status === "succeeded") return "succeeded";
      if (intent.status === "processing") return "processing";
      intent.status = "canceled";
      return "canceled";
    },
  };

  return {
    ...port,
    intents,
    hooks,
    failures,
    setStatus(id: string, status: string) {
      const intent = find(id);
      intent.status = status;
      if (status === "succeeded") {
        intent.receiptUrl = `https://stripe.test/receipt/${id}`;
      }
    },
  };
}
