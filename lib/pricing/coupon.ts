/** The rule for every place that offers or applies a coupon. */
export function isCouponUsable(
  coupon: {
    isActive: boolean;
    expiresAt: Date | null;
    limit: number | null;
    uses: number | null;
  },
  now: Date
): boolean {
  return (
    coupon.isActive &&
    (coupon.expiresAt === null || coupon.expiresAt >= now) &&
    (coupon.limit === null || (coupon.uses ?? 0) < coupon.limit)
  );
}
