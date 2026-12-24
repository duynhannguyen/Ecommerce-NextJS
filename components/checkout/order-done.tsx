"use client";

import Lottie from "@/components/motion/lottie";
import animation from "@/public/order-confirmed.json";

/** Plays once, after a payment that worked. */
export default function OrderDone() {
  return <Lottie data={animation} loop={false} className="mx-auto h-48 w-48" />;
}
