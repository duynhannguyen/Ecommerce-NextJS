/**
 * A form that was open for a long time holds an old slug. It goes to the server
 * only when the admin changed the field.
 */
export function withoutUnchangedSlug<T extends { slug?: string }>(
  values: T,
  changed: boolean | undefined
): T {
  if (changed) return values;
  const { slug, ...rest } = values;
  return rest as T;
}
