"use client";

import { cn } from "@/lib/utils";
import { useRouter, useSearchParams } from "next/navigation";

const PRODUCT_TAGS = [
  { label: "All", value: "", className: "bg-foreground text-background hover:bg-foreground/85" },
  { label: "Tâm lí", value: "tâm lí", className: "bg-yellow-500 text-black hover:bg-yellow-600" },
  { label: "Sổ tay", value: "sổ", className: "bg-pink-500 text-white hover:bg-pink-600" },
  { label: "Văn phòng phẩm", value: "văn phòng phẩm", className: "bg-blue-500 text-white hover:bg-blue-600" },
] as const;

export default function ProductTags() {
  const router = useRouter();
  const params = useSearchParams();
  const activeTag = params.get("tag") ?? "";

  const setFilter = (tag: string) => {
    if (tag) {
      router.push(`/?tag=${encodeURIComponent(tag)}`);
    } else {
      router.push("/");
    }
  };

  return (
    <div
      role="group"
      aria-label="Filter products by category"
      className="my-4 flex flex-wrap items-center justify-center gap-3"
    >
      {PRODUCT_TAGS.map((item) => {
        const isActive = activeTag === item.value;
        return (
          <button
            key={item.value || "all"}
            type="button"
            aria-pressed={isActive}
            onClick={() => setFilter(item.value)}
            className={cn(
              "rounded-full px-3.5 py-1.5 text-xs font-semibold transition-opacity duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              item.className,
              isActive ? "opacity-100 ring-2 ring-ring ring-offset-1" : "opacity-65 hover:opacity-100"
            )}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
