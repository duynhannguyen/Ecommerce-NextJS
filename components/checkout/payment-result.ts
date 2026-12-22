export type FailedPayment =
  /** Nothing was charged, so the customer can try again. */
  | { kind: "retry" }
  /** Stripe has the payment: the confirmation page shows the result. */
  | { kind: "confirm"; paymentIntentId: string }
  | { kind: "unknown" };

type Retrieve = () => Promise<{
  paymentIntent?: { id: string; status: string };
  error?: unknown;
}>;

/**
 * confirmPayment also fails when the connection drops after Stripe took the
 * money, so only a card or field error says that nothing was charged.
 */
export async function checkFailedPayment(
  errorType: string,
  retrieve: Retrieve
): Promise<FailedPayment> {
  if (errorType === "card_error" || errorType === "validation_error") {
    return { kind: "retry" };
  }
  try {
    const { paymentIntent } = await retrieve();
    if (!paymentIntent) return { kind: "unknown" };
    const { id, status } = paymentIntent;
    return status === "succeeded" || status === "processing"
      ? { kind: "confirm", paymentIntentId: id }
      : { kind: "retry" };
  } catch {
    return { kind: "unknown" };
  }
}
