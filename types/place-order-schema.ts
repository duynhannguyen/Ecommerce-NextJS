import * as z from "zod";
import { CartLinesSchema } from "./cart-schema";

export const PlaceOrderSchema = z.object({
  lines: CartLinesSchema.min(1, "Giỏ hàng đang trống"),
  couponCode: z.string().max(50, "Mã giảm giá quá dài").nullable(),
  shipping: z.object({
    name: z
      .string()
      .trim()
      .min(1, "Bạn nhập họ tên nhé")
      .max(100, "Họ tên tối đa 100 ký tự"),
    phone: z
      .string()
      .transform((phone) => phone.replace(/\s/g, ""))
      .pipe(
        z
          .string()
          .regex(
            /^(0|\+84)\d{9}$/,
            "Số điện thoại chưa đúng. Ví dụ: 0912345678"
          )
      ),
    address: z
      .string()
      .trim()
      .min(1, "Bạn nhập địa chỉ nhé")
      .max(300, "Địa chỉ tối đa 300 ký tự"),
  }),
  // Only a ceiling: the server never charges a price that the browser sends.
  expectedTotal: z.number().int().min(0),
});

type AddressParts = {
  line1?: string | null;
  line2?: string | null;
  city?: string | null;
  state?: string | null;
  postal_code?: string | null;
  country?: string;
};

/** One line from the parts of Stripe's AddressElement. The country is VN. */
export const formatAddress = (address: AddressParts) =>
  [
    address.line1,
    address.line2,
    address.city,
    address.state,
    address.postal_code,
  ]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(", ");
