import { expect, test } from "vitest";
import { stripeErrorMessage } from "@/components/checkout/stripe-errors";

test.each([
  ["card_declined", "insufficient_funds", "Thẻ không đủ số dư. Bạn thử thẻ khác nhé."],
  ["expired_card", undefined, "Thẻ đã hết hạn. Bạn thử thẻ khác nhé."],
  ["card_declined", "generic_decline", "Thẻ bị từ chối. Bạn thử thẻ khác nhé."],
  ["incorrect_cvc", undefined, "Mã CVC chưa đúng. Bạn kiểm tra lại nhé."],
  ["something_new", undefined, "Chưa thanh toán được. Bạn thử lại nhé."],
  ["constructor", undefined, "Chưa thanh toán được. Bạn thử lại nhé."],
  [undefined, undefined, "Chưa thanh toán được. Bạn thử lại nhé."],
])("%s / %s", (code, decline, message) =>
  expect(stripeErrorMessage(code, decline)).toBe(message)
);
