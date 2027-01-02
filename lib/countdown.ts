const pad = (value: number) => String(value).padStart(2, "0");

/** Time left until `target`. Never negative: a past target shows zeros. */
export function countdownParts(target: Date, now: Date) {
  const seconds = Math.max(
    Math.ceil((target.getTime() - now.getTime()) / 1000),
    0
  );
  return {
    days: Math.floor(seconds / 86_400),
    hours: pad(Math.floor((seconds % 86_400) / 3600)),
    minutes: pad(Math.floor((seconds % 3600) / 60)),
    seconds: pad(seconds % 60),
    done: seconds === 0,
  };
}
