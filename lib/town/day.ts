import { toVnInput } from "@/lib/vn-time";

/** "2027-01-02", in Vietnam time. */
export const vnDay = (date: Date) => toVnInput(date).slice(0, 10);

/** FNV-1a: the same number for the same text, on every machine. */
export function hash(text: string): number {
  let value = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    value = Math.imul(value ^ text.charCodeAt(i), 0x01000193);
  }
  // One more mix: texts that differ in the last letter must not stay close.
  value = Math.imul(value ^ (value >>> 15), 0x2c1b3c6d);
  value = Math.imul(value ^ (value >>> 12), 0x297a2d39);
  return (value ^ (value >>> 15)) >>> 0;
}
