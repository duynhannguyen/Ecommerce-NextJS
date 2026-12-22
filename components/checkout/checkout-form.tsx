"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  AddressElement,
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import { toast } from "sonner";
import { useCartStore } from "@/lib/client-store";
import { formatPrice } from "@/lib/format-price";
import { GENERIC_ERROR } from "@/lib/generic-error";
import getStripe from "@/lib/get-stripe";
import { MIN_ORDER, type Quote } from "@/lib/pricing/quote";
import { useCartQuote } from "@/lib/use-cart-quote";
import { placeOrder } from "@/server/actions/place-order";
import { formatAddress, PlaceOrderSchema } from "@/types/place-order-schema";
import { Button } from "../ui/button";
import OrderSummary from "./order-summary";
import { stripeErrorMessage } from "./stripe-errors";

const subscribeToNothing = () => () => {};

/** False on the server and during hydration, when the cart is not read yet. */
const useHydrated = () =>
  useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false
  );

type PaymentFormProps = {
  quote: Quote;
  /** The quote is for the cart and coupon on screen, and allows payment. */
  ready: boolean;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  refreshQuote: () => void;
};

function PaymentForm({
  quote,
  ready,
  busy,
  setBusy,
  refreshQuote,
}: PaymentFormProps) {
  const stripe = useStripe();
  const elements = useElements();
  const router = useRouter();
  const [error, setError] = useState("");

  /** Returns a message to show, or nothing when the page is left. */
  async function pay(): Promise<string | undefined> {
    if (!stripe || !elements) return GENERIC_ERROR;
    // Must come first: it checks the fields and can open a wallet sheet.
    const { error: fieldError } = await elements.submit();
    if (fieldError) return fieldError.message ?? stripeErrorMessage();
    const addressElement = elements.getElement("address");
    if (!addressElement) return GENERIC_ERROR;
    const { value } = await addressElement.getValue();

    const { lines, clear } = useCartStore.getState();
    const input = {
      lines,
      couponCode: quote.coupon?.code ?? null,
      shipping: {
        name: value.name,
        phone: value.phone ?? "",
        address: formatAddress(value.address),
      },
      expectedTotal: quote.total,
    };
    const checked = PlaceOrderSchema.safeParse(input);
    if (!checked.success) return checked.error.issues[0].message;

    const response = await placeOrder(input);
    const data = response?.data;
    if (!data) return response?.serverError ?? GENERIC_ERROR;
    if (!data.success) {
      if (data.paidOrderId) {
        toast.success(data.error);
        router.push("/dashboard/orders");
        if (data.cartPaid) clear();
        return;
      }
      if (data.quote) refreshQuote();
      return data.error;
    }

    // A waiting order keeps its price, which can differ from the quote.
    elements.update({ amount: data.success.amount });
    // Only returns on failure: success leaves for the return_url.
    const { error: paymentError } = await stripe.confirmPayment({
      elements,
      clientSecret: data.success.clientSecret,
      confirmParams: {
        return_url: `${window.location.origin}/thanh-toan/hoan-tat`,
      },
    });
    return stripeErrorMessage(paymentError.code, paymentError.decline_code);
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError("");
    let message: string | undefined;
    try {
      message = await pay();
    } catch {
      message = GENERIC_ERROR;
    }
    // Without a message the page is leaving, so the button stays locked.
    if (!message) return;
    setError(message);
    setBusy(false);
  }

  return (
    <form onSubmit={onSubmit} className="min-w-0 space-y-6">
      <section aria-labelledby="address-title" className="space-y-3">
        <h2 id="address-title" className="text-lg font-semibold">
          Địa chỉ nhận hàng
        </h2>
        <AddressElement
          options={{
            mode: "shipping",
            allowedCountries: ["VN"],
            fields: { phone: "always" },
            validation: { phone: { required: "always" } },
          }}
        />
      </section>
      <section aria-labelledby="payment-title" className="space-y-3">
        <h2 id="payment-title" className="text-lg font-semibold">
          Thanh toán
        </h2>
        <PaymentElement />
      </section>
      <p role="alert" className="text-sm font-medium text-destructive">
        {error}
      </p>
      {quote.blockReason && (
        <p className="text-sm text-destructive">{quote.blockReason}</p>
      )}
      <Button
        type="submit"
        className="w-full"
        disabled={!stripe || !elements || !ready || busy}
      >
        {busy
          ? "Đang xử lý…"
          : ready
            ? `Thanh toán ${formatPrice(quote.total)}`
            : "Thanh toán"}
      </Button>
    </form>
  );
}

export default function CheckoutForm() {
  const hydrated = useHydrated();
  const empty = useCartStore((state) => state.lines.length === 0);
  const [coupon, setCoupon] = useState("");
  const [busy, setBusy] = useState(false);
  const { quote, loading, failed, retry } = useCartQuote(coupon);
  const { resolvedTheme } = useTheme();

  if (!hydrated) {
    return <p role="status">Đang tải giỏ hàng…</p>;
  }
  if (empty) {
    return (
      <div className="space-y-4">
        <p>Giỏ hàng đang trống</p>
        <Button asChild>
          <Link href="/">Xem sản phẩm</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      {/* The order must not change while it is being paid. */}
      <fieldset disabled={busy} className="min-w-0">
        <OrderSummary
          quote={quote}
          loading={loading}
          failed={failed}
          retry={retry}
          coupon={coupon}
          onCoupon={setCoupon}
        />
      </fieldset>
      {quote && (
        <Elements
          stripe={getStripe()}
          options={{
            mode: "payment",
            currency: "vnd",
            // Stripe refuses less. The button is locked below this anyway.
            amount: Math.max(quote.total, MIN_ORDER),
            locale: "vi",
            appearance: { theme: resolvedTheme === "dark" ? "night" : "flat" },
          }}
        >
          <PaymentForm
            quote={quote}
            ready={!loading && !failed && quote.canCheckout}
            busy={busy}
            setBusy={setBusy}
            refreshQuote={retry}
          />
        </Elements>
      )}
    </div>
  );
}
