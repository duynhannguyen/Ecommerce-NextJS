import { expect, test } from "vitest";
import { safeCallbackUrl } from "@/lib/safe-callback-url";

test.each([
  "/",
  "/checkout",
  "/checkout/complete?payment_intent=pi_1",
])("giữ %s", (path) => expect(safeCallbackUrl(path)).toBe(path));

test.each([
  undefined,
  null,
  ["/checkout"],
  "",
  "checkout",
  "https://evil.example",
  "javascript:alert(1)",
  "//evil.example",
  "/.//evil.example",
  "/..//evil.example",
  "/%2e//evil.example",
  "/a/..//evil.example",
  "/\\evil.example",
  "/\t/evil.example",
  "/\n/evil.example",
  "/a\u0000",
  "/a\u007f",
  " /checkout",
])("từ chối %j", (value) => expect(safeCallbackUrl(value)).toBe("/"));
