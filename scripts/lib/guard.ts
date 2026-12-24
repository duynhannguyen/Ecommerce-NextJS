import { errorKind } from "@/server/orders/log-failure";

/** A reason to stop that is safe to print: it holds no secret. */
export class Refusal extends Error {}

/**
 * The host of a Neon database. The pooled and the direct host are one endpoint.
 * The URL holds a password, so no error repeats it.
 */
export function neonHost(url: string, name: string): string {
  let host = "";
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    // Reported below, without the value.
  }
  if (!host) throw new Refusal(`${name} không phải URL database hợp lệ.`);
  return host.replace(/^([^.]+)-pooler(?=\.|$)/, "$1");
}

/** Only our own messages are printed: another one could hold a secret. */
export function fail(error: unknown) {
  console.error(
    error instanceof Refusal ? error.message : "Script lỗi",
    error instanceof Refusal ? "" : errorKind(error),
  );
  process.exitCode = 1;
}
