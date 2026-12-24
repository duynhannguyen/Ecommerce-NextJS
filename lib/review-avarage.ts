/**
 * The average that the page and the JSON-LD show: one decimal. 0 without a
 * review.
 */
export const getReviewAvarage = (reviews: number[]) => {
  if (reviews.length === 0) return 0;
  const total = reviews.reduce((acc, review) => acc + review, 0);
  return Math.round((total / reviews.length) * 10) / 10;
};
