/**
 * The coupons whose end date did not pass. A static page can be older than
 * that date. `now` is null before the browser knows the time: the server HTML
 * and the first render in the browser must be equal.
 */
export const openCoupons = <T extends { expiresAt: string | null }>(
  coupons: T[],
  now: number | null
) =>
  coupons.filter(
    ({ expiresAt }) =>
      now === null || expiresAt === null || Date.parse(expiresAt) >= now
  );
