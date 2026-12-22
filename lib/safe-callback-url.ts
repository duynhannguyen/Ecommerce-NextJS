/**
 * Where to go after the login. Only a path of this site: browsers read "//x",
 * "/\x" and a path with a tab or line break as another host.
 */
export function safeCallbackUrl(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/")) return "/";
  if (value[1] === "/" || value[1] === "\\") return "/";
  if (/[\u0000-\u001f\u007f]/.test(value)) return "/";
  // "/.//x" only turns into "//x" when the dots are resolved.
  const { origin, pathname } = new URL(value, "http://n");
  if (origin !== "http://n" || pathname.startsWith("//")) return "/";
  return value;
}
