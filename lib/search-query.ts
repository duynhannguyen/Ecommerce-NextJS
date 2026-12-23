export const MAX_QUERY_LENGTH = 80;

/** What the search reads from a text that a customer typed. */
export function normalizeQuery(query: string): string {
  // Postgres rejects a NUL byte.
  const clean = query.replace(/\0/g, "").trim().normalize("NFC");
  // By code point: half of an emoji is not valid text.
  return Array.from(clean).slice(0, MAX_QUERY_LENGTH).join("").trim();
}
