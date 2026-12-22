const FALLBACK = "Chưa thanh toán được. Bạn thử lại nhé.";

// A Map, so that a code such as "constructor" finds nothing.
const MESSAGES = new Map([
  ["insufficient_funds", "Thẻ không đủ số dư. Bạn thử thẻ khác nhé."],
  ["expired_card", "Thẻ đã hết hạn. Bạn thử thẻ khác nhé."],
  ["card_declined", "Thẻ bị từ chối. Bạn thử thẻ khác nhé."],
  ["incorrect_number", "Số thẻ chưa đúng. Bạn kiểm tra lại nhé."],
  ["incorrect_cvc", "Mã CVC chưa đúng. Bạn kiểm tra lại nhé."],
  ["processing_error", "Cổng thanh toán đang lỗi. Bạn thử lại nhé."],
  [
    "payment_intent_authentication_failure",
    "Chưa xác thực được thẻ. Bạn thử lại nhé.",
  ],
]);

/** The decline code says more than the error code, so it comes first. */
export function stripeErrorMessage(code?: string, declineCode?: string): string {
  return (
    MESSAGES.get(declineCode ?? "") ?? MESSAGES.get(code ?? "") ?? FALLBACK
  );
}
