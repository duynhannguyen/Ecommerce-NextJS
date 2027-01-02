"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AddressElement,
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import { toast } from "sonner";
import UndoNotices from "@/components/cart/undo-notices";
import { useCartStore } from "@/lib/client-store";
import { formatPrice } from "@/lib/format-price";
import { GENERIC_ERROR } from "@/lib/generic-error";
import getStripe from "@/lib/get-stripe";
import { rememberOrder, takeOrder } from "@/lib/paid-order";
import type { RewardCode } from "@/lib/town/rewards";
import { isFreeQuote, MIN_ORDER, type Quote } from "@/lib/pricing/quote";
import { useCartQuote } from "@/lib/use-cart-quote";
import { placeOrder } from "@/server/actions/place-order";
import { formatAddress, PlaceOrderSchema } from "@/types/place-order-schema";
import { Button } from "../ui/button";
import OrderSummary from "./order-summary";
import { checkFailedPayment } from "./payment-result";
import { STRIPE_FONTS } from "./stripe-appearance";
import { stripeErrorMessage } from "./stripe-errors";
import { useStripeAppearance } from "./use-stripe-appearance";

const subscribeToNothing = () => () => {};

/** False on the server and during hydration, when the cart is not read yet. */
const useHydrated = () =>
  useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false
  );

const UNKNOWN_RESULT =
  "Chưa biết thanh toán đã xong hay chưa. Bạn kiểm tra đơn hàng trước khi trả lại nhé.";

/** For the log. Never the form values: they hold the address and phone. */
const describe = (error: unknown) =>
  error instanceof Error ? `${error.name}: ${error.message}` : typeof error;

type Problem = { message: string; checkOrders?: boolean };
const problem = (message: string): Problem => ({ message });

type PaymentFormProps = {
  quote: Quote;
  /** The quote is for the cart and coupon on screen. */
  current: boolean;
  refreshQuote: () => void;
  onLoadError: () => void;
};

function PaymentForm({
  quote,
  current,
  refreshQuote,
  onLoadError,
}: PaymentFormProps) {
  const stripe = useStripe();
  const elements = useElements();
  const router = useRouter();
  const busy = useCartStore((state) => state.paying);
  const setBusy = useCartStore((state) => state.setPaying);
  const [error, setError] = useState<Problem | null>(null);
  // A price that went up must be seen before the customer pays it.
  const priceUp = useCartStore((state) =>
    state.priceChanges.some((change) => change.to > change.from)
  );
  const ready = current && quote.canCheckout && !priceUp;
  const free = isFreeQuote(quote);

  /** Returns what to show, or nothing when the page is left. */
  async function pay(): Promise<Problem | undefined> {
    if (!stripe || !elements) return problem(GENERIC_ERROR);
    // As they are now: the order is for the quote on screen.
    const { lines, clear } = useCartStore.getState();
    // A wallet sheet must not show the amount of an earlier try.
    // Stripe takes no amount of 0.
    if (quote.total > 0) elements.update({ amount: quote.total });
    // No await before this: it checks the fields and can open a wallet sheet.
    const { error: fieldError } = await elements.submit();
    if (fieldError) {
      return problem(fieldError.message ?? stripeErrorMessage());
    }
    const addressElement = elements.getElement("address");
    if (!addressElement) return problem(GENERIC_ERROR);
    const { value } = await addressElement.getValue();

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
    if (!checked.success) return problem(checked.error.issues[0].message);

    const response = await placeOrder(input);
    const data = response?.data;
    if (!data) return problem(response?.serverError ?? GENERIC_ERROR);
    if (!data.success) {
      if (data.paidOrderId) {
        toast.success(data.error);
        router.push("/dashboard/orders");
        if (data.cartPaid) clear();
        // Nothing is left to clear for that order. A later visit to its
        // confirmation page must not empty a newer cart.
        takeOrder(data.paidOrderId);
        return;
      }
      if (data.quote) refreshQuote();
      return problem(data.error ?? GENERIC_ERROR);
    }

    const { orderId, clientSecret, amount } = data.success;
    rememberOrder(orderId);
    if (clientSecret === null) {
      router.push(`/checkout/complete?order=${orderId}`);
      return;
    }
    // A waiting order keeps its price, which can differ from the quote.
    elements.update({ amount });
    return confirm(clientSecret);
  }

  async function confirm(clientSecret: string): Promise<Problem | undefined> {
    let failure: { type: string; code?: string; decline_code?: string };
    try {
      // Only returns on failure: success leaves for the return_url.
      const result = await stripe!.confirmPayment({
        elements: elements!,
        clientSecret,
        confirmParams: {
          return_url: `${window.location.origin}/checkout/complete`,
        },
      });
      failure = result.error;
    } catch (thrown) {
      console.error("confirmPayment failed", describe(thrown));
      failure = { type: "api_connection_error" };
    }

    const outcome = await checkFailedPayment(failure.type, () =>
      stripe!.retrievePaymentIntent(clientSecret)
    );
    if (outcome.kind === "confirm") {
      const id = encodeURIComponent(outcome.paymentIntentId);
      router.push(`/checkout/complete?payment_intent=${id}`);
      return;
    }
    if (outcome.kind === "unknown") {
      return { message: UNKNOWN_RESULT, checkOrders: true };
    }
    return problem(stripeErrorMessage(failure.code, failure.decline_code));
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    // The store, not `busy`: a second Enter can come before the next render.
    if (!ready || useCartStore.getState().paying) return;
    setBusy(true);
    setError(null);
    let failure: Problem | undefined;
    try {
      failure = await pay();
    } catch (thrown) {
      console.error("Checkout failed", describe(thrown));
      failure = problem(GENERIC_ERROR);
    }
    // Nothing to show: the page is leaving, so the button stays locked.
    if (!failure) return;
    setError(failure);
    setBusy(false);
  }

  return (
    <form onSubmit={onSubmit} className="min-w-0 space-y-6">
      <section aria-labelledby="address-title" className="space-y-3">
        <h2 id="address-title" className="text-lg font-semibold">
          Địa chỉ nhận hàng
        </h2>
        <AddressElement
          onLoadError={onLoadError}
          options={{
            mode: "shipping",
            allowedCountries: ["VN"],
            fields: { phone: "always" },
            validation: { phone: { required: "always" } },
          }}
        />
      </section>
      {!free && (
        <section aria-labelledby="payment-title" className="space-y-3">
          <h2 id="payment-title" className="text-lg font-semibold">
            Thanh toán
          </h2>
          <PaymentElement onLoadError={onLoadError} />
        </section>
      )}
      <p role="alert" className="text-sm font-medium text-destructive">
        {error?.message}{" "}
        {error?.checkOrders && (
          <Link href="/dashboard/orders" className="underline">
            Xem đơn hàng
          </Link>
        )}
      </p>
      {current && quote.blockReason && (
        <p className="text-sm text-destructive">{quote.blockReason}</p>
      )}
      {priceUp && (
        <p role="alert" className="text-sm font-medium text-destructive">
          Giá một món vừa tăng. Bạn xem lại giá và bấm &quot;Đã hiểu&quot;
          ở món đó để tiếp tục.
        </p>
      )}
      <Button
        type="submit"
        className="w-full aria-disabled:opacity-50"
        // aria-disabled while busy: the keyboard focus stays on the button.
        disabled={!busy && (!stripe || !elements || !ready)}
        aria-disabled={busy}
      >
        {busy
          ? "Đang xử lý…"
          : free
            ? "Đặt hàng"
            : ready
              ? `Thanh toán ${formatPrice(quote.total)}`
              : "Thanh toán"}
      </Button>
    </form>
  );
}

const NO_CODES: RewardCode[] = [];

export default function CheckoutForm({
  codes = NO_CODES,
}: {
  /** What this customer earned in the 3D town. */
  codes?: RewardCode[];
}) {
  const hydrated = useHydrated();
  const empty = useCartStore((state) => state.lines.length === 0);
  const [coupon, setCoupon] = useState("");
  const busy = useCartStore((state) => state.paying);
  const setBusy = useCartStore((state) => state.setPaying);
  const { quote, loading, failed, retry } = useCartQuote(coupon, {
    fresh: true,
  });
  const appearance = useStripeAppearance();
  const [stripeFailed, setStripeFailed] = useState(false);
  const lastQuote = useRef<Quote | null>(null);
  if (quote) lastQuote.current = quote;
  // The Elements must stay while a payment runs, even if the lines change.
  const elementsQuote = quote ?? (busy ? lastQuote.current : null);

  useEffect(() => {
    getStripe().then((stripe) => {
      if (!stripe) setStripeFailed(true);
    });
    // The browser Back button can restore this page as it was: still paying.
    const unlock = (event: PageTransitionEvent) => {
      if (event.persisted) setBusy(false);
    };
    window.addEventListener("pageshow", unlock);
    return () => {
      window.removeEventListener("pageshow", unlock);
      setBusy(false);
    };
  }, [setBusy]);

  if (!hydrated) {
    return <p role="status">Đang tải giỏ hàng…</p>;
  }
  if (empty && !busy) {
    return (
      <div className="space-y-4">
        <p>Giỏ hàng đang trống</p>
        <Button asChild>
          <Link href="/">Xem sản phẩm</Link>
        </Button>
        {/* The last line was removed here: the way back stays. */}
        <UndoNotices />
      </div>
    );
  }

  return (
    <div className="grid items-start gap-8 lg:grid-cols-2">
      {/* The order must not change while it is being paid. */}
      <fieldset disabled={busy} className="min-w-0">
        <OrderSummary
          quote={quote}
          loading={loading}
          failed={failed}
          retry={retry}
          coupon={coupon}
          codes={codes}
          onCoupon={setCoupon}
        />
      </fieldset>
      {stripeFailed ? (
        <p role="alert" className="text-sm font-medium text-destructive">
          Chưa tải được phần thanh toán. Bạn tải lại trang nhé.
        </p>
      ) : elementsQuote && (
        <Elements
          stripe={getStripe()}
          options={{
            mode: "payment",
            currency: "vnd",
            // Stripe refuses less. The button is locked below this anyway.
            amount: Math.max(elementsQuote.total, MIN_ORDER),
            locale: "vi",
            appearance,
            fonts: STRIPE_FONTS,
          }}
        >
          <PaymentForm
            quote={elementsQuote}
            current={!loading && !failed}
            refreshQuote={retry}
            onLoadError={() => setStripeFailed(true)}
          />
        </Elements>
      )}
    </div>
  );
}
