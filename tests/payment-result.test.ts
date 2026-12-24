import { describe, expect, test, vi } from "vitest";
import { checkFailedPayment } from "@/components/checkout/payment-result";

const answer = (status: string) =>
  vi.fn(async () => ({ paymentIntent: { id: "pi_1", status } }));

describe("checkFailedPayment", () => {
  test.each(["card_error", "validation_error"])(
    "%s: thẻ chưa bị trừ, không cần hỏi Stripe",
    async (type) => {
      const retrieve = answer("succeeded");
      expect(await checkFailedPayment(type, retrieve)).toEqual({
        kind: "retry",
      });
      expect(retrieve).not.toHaveBeenCalled();
    }
  );

  test.each(["succeeded", "processing"])(
    "mất mạng nhưng PI %s thì sang trang xác nhận",
    async (status) =>
      expect(
        await checkFailedPayment("api_connection_error", answer(status))
      ).toEqual({ kind: "confirm", paymentIntentId: "pi_1" })
  );

  test.each(["requires_payment_method", "requires_action", "canceled"])(
    "PI %s thì báo lỗi thường",
    async (status) =>
      expect(await checkFailedPayment("api_error", answer(status))).toEqual({
        kind: "retry",
      })
  );

  test.each([
    ["Stripe trả lỗi", async () => ({ error: { type: "api_error" } })],
    [
      "gọi Stripe bị ném lỗi",
      async () => {
        throw new Error("offline");
      },
    ],
  ])("%s thì chưa biết kết quả", async (_name, retrieve) =>
    expect(await checkFailedPayment("api_error", retrieve)).toEqual({
      kind: "unknown",
    })
  );
});
