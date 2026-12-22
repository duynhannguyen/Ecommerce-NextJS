import "server-only";

/** Error type and code only: a message could hold customer data. */
export function logFailure(what: string, orderId: number, error: unknown) {
  const { type, code, name } = error as {
    type?: string;
    code?: string;
    name?: string;
  };
  console.error(what, { orderId, type: type ?? name, code });
}
