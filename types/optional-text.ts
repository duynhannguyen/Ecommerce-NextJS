import * as z from "zod";

/**
 * An optional text field. An empty box becomes null, which clears the stored
 * value. A field that was not sent stays undefined, which changes nothing.
 * null passes too: the form sends what this schema already turned into null.
 */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { message: `Tối đa ${max} ký tự.` })
    .nullable()
    .transform((value) => value || null)
    .optional();
