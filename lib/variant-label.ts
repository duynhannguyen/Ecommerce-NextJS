/** The name of a variant that a customer sees. */
export const variantLabel = (variant: {
  label: string | null;
  productType: string;
}) => variant.label?.trim() || variant.productType;

/** A cart line. A product with one variant needs no second name. */
export function lineName(line: {
  title: string;
  variantName: string;
  soleVariant?: boolean;
}) {
  const { title, variantName, soleVariant } = line;
  const repeats = !variantName || variantName.trim() === title.trim();
  return soleVariant || repeats ? title : `${title} - ${variantName}`;
}
