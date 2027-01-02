"use client";

import { useEffect, useState } from "react";
import { countdownParts } from "@/lib/countdown";
import { formatVn } from "@/lib/vn-time";
import { useServerNow } from "@/lib/server-clock";
import { cn } from "@/lib/utils";

function Digits({ value, unit }: { value: string; unit: string }) {
  return (
    // A new key restarts the flip each time that the digits change.
    <span className="flex flex-col items-center">
      <span
        key={value}
        className="min-w-[2ch] rounded-md bg-background px-1.5 py-0.5 text-center font-display text-lg font-bold tabular-nums text-foreground motion-safe:animate-digit-flip"
      >
        {value}
      </span>
      <span className="mt-0.5 text-[11px] font-medium opacity-80">{unit}</span>
    </span>
  );
}

/**
 * Time left until `target`. The server HTML has the time in words only: the
 * digits start after the browser has the clock of the server.
 */
export default function Countdown({
  target,
  asOf,
  prefix,
  className,
}: {
  target: string;
  /** The time of the cached page: the first render uses it. */
  asOf: string;
  /** "Kết thúc sau" or "Bắt đầu sau". */
  prefix: string;
  className?: string;
}) {
  const now = useServerNow(new Date(asOf));
  const [started, setStarted] = useState(false);
  useEffect(() => setStarted(true), []);
  const end = new Date(target);
  const parts = countdownParts(end, now);
  const spoken = `${prefix} lúc ${formatVn(end)}`;

  return (
    // A timer role without live updates: a screen reader does not read each second.
    <div
      role="timer"
      aria-label={spoken}
      aria-live="off"
      className={cn("flex items-end gap-1.5", className)}
    >
      {started ? (
        <>
          {parts.days > 0 && <Digits value={String(parts.days)} unit="ngày" />}
          <Digits value={parts.hours} unit="giờ" />
          <Digits value={parts.minutes} unit="phút" />
          <Digits value={parts.seconds} unit="giây" />
        </>
      ) : (
        <span className="text-sm font-semibold">{spoken}</span>
      )}
    </div>
  );
}
