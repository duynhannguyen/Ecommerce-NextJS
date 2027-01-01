"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { cameFromTown } from "@/lib/town-visited";

/** After a payment, for a customer who shopped in the 3D town. */
export default function BackToTown() {
  const [shown, setShown] = useState(false);
  useEffect(() => setShown(cameFromTown()), []);
  if (!shown) return null;
  return (
    <p>
      <Link
        href="/town"
        className="inline-flex min-h-11 items-center rounded-sm underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        Về phố
      </Link>
    </p>
  );
}
