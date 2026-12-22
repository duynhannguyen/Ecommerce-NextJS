import type { Metadata } from "next";
import { redirect } from "next/navigation";
import CheckoutForm from "@/components/checkout/checkout-form";
import { SITE } from "@/lib/site";
import { auth } from "@/server/auth";

export const metadata: Metadata = { title: `Thanh toán | ${SITE.shortName}` };

export default async function Page() {
  const session = await auth();
  if (!session?.user?.id) redirect("/auth/login?callbackUrl=/thanh-toan");

  return (
    <main className="mx-auto max-w-5xl py-6">
      <h1 className="mb-6 text-2xl font-bold">Thanh toán</h1>
      <CheckoutForm />
    </main>
  );
}
