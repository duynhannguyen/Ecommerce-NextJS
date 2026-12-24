import type { StripePort } from "@/server/orders/stripe-port";

type Intent = NonNullable<Awaited<ReturnType<StripePort["get"]>>>;
type Method = "create" | "get" | "cancel" | "setReceiptEmail";

/**
 * In-memory Stripe. It remembers the status of every PaymentIntent. Hooks run
 * once, during a call, to put another request between two steps of the code
 * under test. A deleted intent is one that Stripe cannot find.
 */
export function fakeStripe() {
  const intents = new Map<string, Intent>();
  const hooks: Partial<Record<Method, () => unknown>> = {};
  // How many of the next calls fail.
  const failures: Partial<Record<Method, number>> = {};
  const keys = new Map<string, string>();
  const receiptEmails = new Map<string, string>();

  /** A hook runs once per arming. */
  async function enter(method: Method) {
    const hook = hooks[method];
    delete hooks[method];
    await hook?.();
    if (failures[method]) {
      failures[method]!--;
      throw new Error(`Stripe ${method} failed`);
    }
  }

  function find(id: string) {
    const intent = intents.get(id);
    if (!intent) throw new Error(`No such PaymentIntent: ${id}`);
    return intent;
  }

  const port: StripePort = {
    async create({ amount, orderId, idempotencyKey }) {
      const id = `pi_${orderId}`;
      const existing = intents.get(id);
      // Stripe would make a second PaymentIntent for a second key.
      if (existing && keys.get(id) !== idempotencyKey) {
        throw new Error("Second idempotency key for one order");
      }
      keys.set(id, idempotencyKey);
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
    async setReceiptEmail(id, email) {
      await enter("setReceiptEmail");
      find(id);
      receiptEmails.set(id, email);
    },
    async get(id) {
      await enter("get");
      const intent = intents.get(id);
      return intent ? { ...intent } : null;
    },
    async cancel(id) {
      await enter("cancel");
      const intent = intents.get(id);
      if (!intent) return "canceled";
      if (intent.status === "succeeded") return "succeeded";
      if (intent.status === "processing") return "processing";
      intent.status = "canceled";
      return "canceled";
    },
  };

  return {
    ...port,
    intents,
    keys,
    receiptEmails,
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
