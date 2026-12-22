import "server-only";

/** Error type and code only: a message could hold customer data. */
export function errorKind(error: unknown) {
  const { type, code, name } = error as {
    type?: string;
    code?: string;
    name?: string;
  };
  return { type: type ?? name, code };
}

export function logFailure(what: string, orderId: number, error: unknown) {
  console.error(what, { orderId, ...errorKind(error) });
}
