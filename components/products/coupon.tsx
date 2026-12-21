"use client";

import { Card, CardContent } from "@/components/ui/card";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
} from "@/components/ui/carousel";
import { ProductWithCode } from "@/lib/infer-type";
import { Clipboard, ClipboardCheck } from "lucide-react";
import { useState } from "react";

export default function Coupon({
  couponList,
}: {
  couponList?: ProductWithCode[];
}) {
  const [copiedCode, setCopiedCode] = useState("");

  const onCopyClipCode = (code: string) => {
    setCopiedCode(code);
    navigator.clipboard.writeText(code);
    setTimeout(() => {
      setCopiedCode("");
    }, 3000);
  };

  if (!couponList || couponList.length === 0) {
    return null;
  }

  return (
    <div className="my-4">
      <p className="mb-2 text-sm font-medium text-foreground">
        Available coupons
      </p>
      <Carousel opts={{ align: "start" }} className="w-full max-w-xl">
        <CarouselContent>
          {couponList.map((code) => (
            <CarouselItem
              key={code.discountCodeId}
              className="basis-1/2 sm:basis-1/3"
            >
              <div className="p-1">
                <Card>
                  <CardContent className="flex items-center justify-between gap-2 px-3 py-2">
                    <span className="truncate text-sm font-semibold">
                      {code.codeOnProduct.code}
                    </span>
                    <button
                      type="button"
                      aria-label={`Copy coupon code ${code.codeOnProduct.code}`}
                      className="rounded-sm p-1 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={() => onCopyClipCode(code.codeOnProduct.code)}
                    >
                      {copiedCode === code.codeOnProduct.code ? (
                        <ClipboardCheck
                          aria-hidden="true"
                          className="text-primary"
                          size={14}
                        />
                      ) : (
                        <Clipboard aria-hidden="true" size={14} />
                      )}
                    </button>
                  </CardContent>
                </Card>
              </div>
            </CarouselItem>
          ))}
        </CarouselContent>
      </Carousel>
    </div>
  );
}
