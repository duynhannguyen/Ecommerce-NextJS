const MAX_LENGTH = 80;

/** Removes Vietnamese accents. "đ" does not decompose, so it goes first. */
export function stripAccents(input: string): string {
  return input
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function slugify(input: string): string {
  const slug = stripAccents(input)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  if (slug.length <= MAX_LENGTH) return slug || "san-pham";
  // One character more shows whether the limit falls between two words.
  const end = slug.slice(0, MAX_LENGTH + 1).lastIndexOf("-");
  return slug.slice(0, end > 0 ? end : MAX_LENGTH);
}

export function uniqueSlug(base: string, taken: Set<string>): string {
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}
