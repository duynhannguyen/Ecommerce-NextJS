import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import BackToTown from "@/components/checkout/back-to-town";
import ClearCart from "@/components/checkout/clear-cart";
import OrderDone from "@/components/checkout/order-done";
import { Button } from "@/components/ui/button";
import { auth } from "@/server/auth";
import {
  getConfirmation,
  getFreeConfirmation,
} from "@/server/orders/confirmation";
import { orderDeps } from "@/server/orders/deps";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Đơn hàng",
  robots: { index: false },
};

type Props = {
  searchParams: {
    payment_intent?: string | string[];
    /** An order with nothing to pay has no PaymentIntent. */
    order?: string | string[];
  };
};

export default async function Page({ searchParams }: Props) {
  const { payment_intent: intent, order } = searchParams;
  const here =
    typeof intent === "string"
      ? `/checkout/complete?payment_intent=${encodeURIComponent(intent)}`
      : typeof order === "string"
        ? `/checkout/complete?order=${encodeURIComponent(order)}`
        : "/checkout/complete";
  const session = await auth();
  if (!session?.user?.id) {
    redirect(`/auth/login?callbackUrl=${encodeURIComponent(here)}`);
  }

  const result =
    order === undefined
      ? await getConfirmation(orderDeps, session.user.id, intent)
      : await getFreeConfirmation(orderDeps, session.user.id, order);
  const view = {
    paid: {
      title: "Cảm ơn bạn đã mua hàng!",
      text: result.view === "paid" ? `Mã đơn của bạn: #${result.orderId}` : "",
      href: "/dashboard/orders",
      link: "Xem đơn hàng",
    },
    review: {
      title: "Đơn này đã đóng",
      text:
        result.view === "review"
          ? `Shop đã nhận được tiền nhưng đơn #${result.orderId} đã đóng. Bạn liên hệ shop để được hoàn tiền, và đừng trả thêm lần nữa nhé.`
          : "",
      href: "/dashboard/orders",
      link: "Xem đơn hàng",
    },
    processing: {
      title: "Ngân hàng đang xử lý",
      text: "Ngân hàng đang xử lý. Bạn không cần trả lại lần nữa.",
      href: "/dashboard/orders",
      link: "Xem đơn hàng",
    },
    unpaid: {
      title: "Đơn chưa được thanh toán",
      text: "Bạn quay lại trang thanh toán để thử lại nhé.",
      href: "/checkout",
      link: "Về trang thanh toán",
    },
    unknown: {
      title: "Chưa kiểm tra được thanh toán",
      text: "Bạn đợi một chút rồi tải lại trang nhé. Đừng trả thêm lần nữa.",
      href: here,
      link: "Tải lại",
    },
  }[result.view];

  return (
    <div className="mx-auto max-w-md space-y-4 py-12 text-center">
      {result.view === "paid" && <OrderDone />}
      <h1 className="text-2xl font-bold">{view.title}</h1>
      <p className="break-words">{view.text}</p>
      <Button asChild>
        {/* A plain link, so that "Tải lại" asks the server again. */}
        {result.view === "unknown" ? (
          <a href={view.href}>{view.link}</a>
        ) : (
          <Link href={view.href}>{view.link}</Link>
        )}
      </Button>
      <BackToTown />
      {result.view === "paid" && <ClearCart orderId={result.orderId} />}
    </div>
  );
}
