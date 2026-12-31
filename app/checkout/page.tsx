import type { Metadata } from "next";
import { redirect } from "next/navigation";
import CheckoutForm from "@/components/checkout/checkout-form";
import { db } from "@/server";
import { auth } from "@/server/auth";
import { errorKind } from "@/server/orders/log-failure";
import { listMyCodes } from "@/server/town/rewards";

export const metadata: Metadata = {
  title: "Thanh toán",
  robots: { index: false },
};

/** A gift must never stop an order. */
async function readCodes(userId: string) {
  try {
    return await listMyCodes(db, userId, new Date());
  } catch (error) {
    console.error("Could not read the codes of a customer", errorKind(error));
    return [];
  }
}

export default async function Page() {
  const session = await auth();
  if (!session?.user?.id) redirect("/auth/login?callbackUrl=/checkout");

  return (
    <div className="mx-auto max-w-5xl py-6">
      <h1 className="mb-6 text-2xl font-bold">Thanh toán</h1>
      <CheckoutForm codes={await readCodes(session.user.id)} />
    </div>
  );
}
