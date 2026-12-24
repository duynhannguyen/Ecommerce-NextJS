import { expect, test } from "vitest";
import { getReviewAvarage } from "@/lib/review-avarage";

test("một số lẻ, làm tròn giống nhau cho trang và JSON-LD", () => {
  // toFixed(1) alone gives "4.3" for 4.35.
  expect(getReviewAvarage([4.35])).toBe(4.4);
  expect(getReviewAvarage([4.35]).toFixed(1)).toBe("4.4");
  expect(getReviewAvarage([5, 4, 4])).toBe(4.3);
  expect(getReviewAvarage([])).toBe(0);
});
