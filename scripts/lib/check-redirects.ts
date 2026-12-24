import { asc, eq } from "drizzle-orm";
import { htmlToText } from "@/lib/plain-text";
import type { Db } from "@/server/db-types";
import { Product, productVariants } from "@/server/schema";
import { Refusal } from "./guard";

/** An old variant id. `name` is null if the page does not show the variant. */
export type Target = { id: number; name: string | null };

/** No variant has this id. */
const UNKNOWN_ID = 999999999;

export function readCheckArgs(args: string[]) {
  const [url, file, ...rest] = args;
  if (!url || !/^https?:\/\//.test(url) || rest.length > 0) {
    throw new Refusal("Cách dùng: npm run redirects:check -- <url> [file-id]");
  }
  return { base: url.replace(/\/+$/, ""), file };
}

/** One variant on each line: the id, then the name if you want it checked. */
export function parseIdFile(text: string): Target[] {
  return text
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .map((line) => {
      const found = /^\s*(\d+)(?:\s+(.*?))?\s*$/.exec(line);
      if (!found) throw new Refusal("File id có dòng không bắt đầu bằng số.");
      return { id: Number(found[1]), name: found[2] || null };
    });
}

/** Read only. A hidden product answers 404 on purpose, so it is not listed. */
export async function listTargets(db: Db): Promise<Target[]> {
  const rows = await db
    .select({
      id: productVariants.id,
      label: productVariants.label,
      productType: productVariants.productType,
      hidden: productVariants.hidden,
    })
    .from(productVariants)
    .innerJoin(Product, eq(Product.id, productVariants.productId))
    .where(eq(Product.hidden, false))
    .orderBy(asc(productVariants.id));
  return rows.map(({ id, label, productType, hidden }) => ({
    id,
    name: hidden ? null : label?.trim() || productType,
  }));
}

const get = (url: string | URL) =>
  fetch(url, { redirect: "manual", signal: AbortSignal.timeout(30_000) });

/** The text that a reader sees, without the accent form or extra spaces. */
const plain = (html: string) => htmlToText(html).normalize("NFC");

/** Why the old address of a variant is wrong, or null if it is right. */
async function problemOf(
  base: string,
  { id, name }: Target,
): Promise<string | null> {
  const old = await get(`${base}/products/${id}`);
  if (old.status !== 308) return `trả ${old.status}, cần 308`;
  const location = old.headers.get("location");
  if (!location) return "308 không có địa chỉ đích";

  const target = new URL(location, base);
  if (
    !target.pathname.startsWith("/san-pham/") ||
    target.searchParams.get("phan-loai") !== String(id)
  ) {
    return `chuyển sai chỗ: ${location}`;
  }
  // The path only: the redirect must not send the check to another site.
  const page = await get(`${base}${target.pathname}${target.search}`);
  if (page.status !== 200) return `trang đích trả ${page.status}: ${location}`;
  const html = await page.text();

  // The canonical can name the real domain while we check another address.
  const link = /<link\b[^>]*\brel="canonical"[^>]*>/i.exec(html)?.[0];
  const href = link && /\bhref="([^"]*)"/i.exec(link)?.[1];
  if (!href) return "trang đích không có canonical";
  const canonical = new URL(href, base);
  if (canonical.pathname !== target.pathname || canonical.search) {
    return `canonical sai: ${href}`;
  }

  if (name !== null) {
    const wanted = name.normalize("NFC").replace(/\s+/g, " ").trim();
    if (!plain(html).includes(wanted)) {
      return `trang đích không có tên phân loại "${wanted}"`;
    }
  }
  return null;
}

async function unknownProblem(base: string): Promise<string | null> {
  const { status } = await get(`${base}/products/${UNKNOWN_ID}`);
  return status === 404 ? null : `trả ${status}, cần 404`;
}

/** True if every old address is right and an unknown one answers 404. */
export async function checkRedirects(
  base: string,
  targets: Target[],
  print: (line: string) => void,
): Promise<boolean> {
  const safely = async (check: Promise<string | null>) => {
    try {
      return await check;
    } catch {
      return "không gọi được địa chỉ này";
    }
  };

  let passed = 0;
  // One at a time: the check must not load the site.
  for (const target of targets) {
    const problem = await safely(problemOf(base, target));
    if (problem) print(`SAI /products/${target.id}: ${problem}`);
    else passed++;
  }
  const unknown = await safely(unknownProblem(base));
  if (unknown) print(`SAI /products/${UNKNOWN_ID}: ${unknown}`);

  print(`Link cũ đúng: ${passed}/${targets.length}`);
  print(`Id không có thật trả 404: ${unknown ? "sai" : "đúng"}`);
  return targets.length > 0 && passed === targets.length && !unknown;
}
