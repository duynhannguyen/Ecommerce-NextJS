import "server-only";
import { SQL, sql } from "drizzle-orm";
import type { Db } from "../db-types";
import { Product, productVariants, variantsTags } from "../schema";
import { listProducts } from "./queries";
import type { ProductCard } from "./types";

export const MAX_QUERY_LENGTH = 80;

/** What the search reads from a text that a customer typed. */
export function normalizeQuery(query: string): string {
  // Postgres rejects a NUL byte.
  const clean = query.replace(/\0/g, "").trim().normalize("NFC");
  // By code point: half of an emoji is not valid text.
  return Array.from(clean).slice(0, MAX_QUERY_LENGTH).join("").trim();
}

/** The same for a word and for the text: no case, no accents, "đ" is "d". */
const fold = (text: SQL) => sql`lower(unaccent(normalize(${text}, NFC)))`;

/**
 * Every word is in the text. With `fuzzy`, a word can also be close to a word
 * of the text, for a typing error.
 */
function hasEveryWord(text: SQL, words: string[], fuzzy: boolean) {
  return sql.join(
    words.map((word) => {
      const folded = fold(sql`${word}::text`);
      // After the folding: unaccent can turn a character into "%".
      const literal = sql`replace(replace(replace(${folded}, '\\', '\\\\'), '%', '\\%'), '_', '\\_')`;
      const exact = sql`${text} like '%' || ${literal} || '%' escape '\\'`;
      const match = fuzzy
        ? sql`(${exact} or word_similarity(${folded}, ${text}) >= 0.5)`
        : exact;
      // A word of accent marks only folds to nothing, which is in every text.
      return sql`(${folded} <> '' and ${match})`;
    }),
    sql` and `,
  );
}

/**
 * Product id to rank: 0 the name matches, 1 the author, 2 anything else. Hidden
 * variants give no words. The caller keeps only the products on sale.
 */
async function matchRanks(db: Db, words: string[], fuzzy: boolean) {
  const visible = sql`${productVariants.productId} = ${Product.id} and not ${productVariants.hidden}`;
  const labels = sql`(select string_agg(coalesce(nullif(trim(${productVariants.label}), ''), ${productVariants.productType}), ' ') from ${productVariants} where ${visible})`;
  const tags = sql`(select string_agg(${variantsTags.tag}, ' ') from ${variantsTags} join ${productVariants} on ${variantsTags.variantId} = ${productVariants.id} where ${visible})`;
  const name = sql`name`;
  const author = sql`author`;
  const body = sql`body`;

  // Raw SQL: the query builder drops table names that the subqueries need.
  const result = await db.execute(sql`
    select id, case
      when ${hasEveryWord(name, words, fuzzy)} then 0
      when ${hasEveryWord(author, words, fuzzy)} then 1
      else 2
    end as rank
    from (
      select
        ${Product.id} as id,
        ${fold(sql`${Product.title}`)} as name,
        ${fold(sql`coalesce(${Product.author}, '')`)} as author,
        ${fold(sql`concat_ws(' ', ${Product.title}, ${Product.author}, ${Product.brand}, ${tags}, ${labels})`)} as body
      from ${Product}
      -- Stops Postgres from inlining this query and folding the text each time.
      offset 0
    ) as document
    where ${hasEveryWord(body, words, fuzzy)}
  `);
  // Both drivers answer with `rows`; the shared type does not say so.
  const { rows } = result as unknown as {
    rows: { id: number; rank: number }[];
  };
  return new Map(rows.map((row) => [row.id, row.rank]));
}

/** The words to search for: each one once, without "?" or "-" on its own. */
function searchWords(query: string): string[] {
  const words = normalizeQuery(query).toLowerCase().split(/\s+/);
  return Array.from(new Set(words.filter((word) => /[\p{L}\p{N}]/u.test(word))));
}

/**
 * The products for a query. `exact` is false if no product has every word, and
 * the products are only close to what was typed.
 */
export async function searchWithMatch(
  db: Db,
  query: string,
  limit = 24,
): Promise<{ products: ProductCard[]; exact: boolean }> {
  const words = searchWords(query);
  if (words.length === 0) return { products: [], exact: true };

  // The products on sale, newest first. The sort by rank keeps that order.
  const products = await listProducts(db);
  for (const fuzzy of [false, true]) {
    const ranks = await matchRanks(db, words, fuzzy);
    const found = products.filter((product) => ranks.has(product.id));
    if (found.length > 0) {
      found.sort((a, b) => ranks.get(a.id)! - ranks.get(b.id)!);
      return { products: found.slice(0, limit), exact: !fuzzy };
    }
  }
  return { products: [], exact: true };
}

export async function searchProducts(
  db: Db,
  query: string,
  limit?: number,
): Promise<ProductCard[]> {
  return (await searchWithMatch(db, query, limit)).products;
}
