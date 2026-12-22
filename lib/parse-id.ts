/** The largest value of a Postgres integer column. */
export const MAX_ID = 2_147_483_647;

/** A row id from a URL, or null if the text cannot be one. */
export function parseId(value: string): number | null {
  if (!/^\d+$/.test(value)) return null;
  const id = Number(value);
  return id > 0 && id <= MAX_ID ? id : null;
}
