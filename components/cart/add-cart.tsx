"use client";

import { useCartStore } from "@/lib/client-store";
import { useState } from "react";
import { Button } from "../ui/button";
import { Minus, Plus } from "lucide-react";
import { toast } from "sonner";

type AddCartProps = {
  id: number;
  productId: number;
  title: string;
  price: number;
  type: string;
  image: string;
};

export default function AddCart({
  id,
  productId,
  title,
  price,
  type,
  image,
}: AddCartProps) {
  const { addToCart } = useCartStore();
  const [quantity, setQuantity] = useState(1);

  return (
    <>
      <div className="my-4 flex items-center justify-stretch gap-4">
        <Button
          type="button"
          aria-label="Decrease quantity"
          onClick={() => {
            if (quantity > 1) setQuantity(quantity - 1);
          }}
          disabled={quantity <= 1}
          className="text-primary"
          variant="secondary"
        >
          <Minus aria-hidden="true" size={18} strokeWidth={3} />
        </Button>
        <div
          aria-live="polite"
          className="flex h-10 flex-1 items-center justify-center rounded-md bg-muted text-sm font-semibold tabular-nums text-foreground"
        >
          Quantity: {quantity}
        </div>
        <Button
          type="button"
          aria-label="Increase quantity"
          onClick={() => {
            setQuantity(quantity + 1);
          }}
          className="text-primary"
          variant="secondary"
        >
          <Plus aria-hidden="true" size={18} strokeWidth={3} />
        </Button>
      </div>
      <Button
        type="button"
        onClick={() => {
          toast.success(`Added ${title} ${type} to your cart!`);
          addToCart({
            id: productId,
            name: `${title} ${type}`,
            image,
            price,
            variant: {
              variantId: id,
              quantity,
            },
          });
        }}
      >
        Add to cart
      </Button>
    </>
  );
}
