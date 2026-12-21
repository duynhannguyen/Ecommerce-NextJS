import { useCartStore } from "@/lib/client-store";
import { motion } from "framer-motion";
import { Check, CreditCard, ShoppingCart } from "lucide-react";

export default function CartProgress() {
  const { checkoutProgress } = useCartStore();
  const progress =
    checkoutProgress === "cart-page"
      ? 0
      : checkoutProgress === "payment-page"
      ? 0.5
      : 1;

  return (
    <div className="flex items-center justify-center pb-6">
      <div className="relative h-3 w-64 rounded-md bg-muted">
        <div className="absolute left-0 top-0 flex h-full w-full items-center justify-between">
          <motion.span
            className="absolute left-0 top-0 z-10 h-full w-full origin-left rounded-md bg-primary"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: progress }}
            transition={{ duration: 0.25, ease: "easeOut" }}
          />
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.1 }}
            className="z-20 rounded-full bg-primary p-2"
          >
            <ShoppingCart
              aria-hidden="true"
              className="text-primary-foreground"
              size={14}
            />
          </motion.div>
          <motion.div
            initial={{ scale: 0 }}
            animate={{
              scale:
                checkoutProgress === "payment-page" ||
                checkoutProgress === "confirmation-page"
                  ? 1
                  : 0,
            }}
            transition={{ delay: 0.1 }}
            className="z-20 rounded-full bg-primary p-2"
          >
            <CreditCard
              aria-hidden="true"
              className="text-primary-foreground"
              size={14}
            />
          </motion.div>
          <motion.div
            initial={{ scale: 0 }}
            animate={{
              scale: checkoutProgress === "confirmation-page" ? 1 : 0,
            }}
            transition={{ delay: 0.1 }}
            className="z-20 rounded-full bg-primary p-2"
          >
            <Check
              aria-hidden="true"
              className="text-primary-foreground"
              size={14}
            />
          </motion.div>
        </div>
      </div>
    </div>
  );
}
