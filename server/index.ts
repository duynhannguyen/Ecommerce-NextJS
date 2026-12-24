import "server-only";
import { neon, type HTTPTransactionOptions } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "@/server/schema";

const connect = (fetchOptions: HTTPTransactionOptions<false, false>["fetchOptions"]) =>
  drizzle(neon(process.env.POSTGRES_URL as string, { fetchOptions }), {
    schema,
    // The query logger prints parameters: live tokens, codes and hashes.
    logger: false,
  });

/**
 * Always reads the database. Each query is a fetch, and Next.js 14 keeps a
 * fetch forever if nothing says otherwise, even in a force-dynamic route.
 */
export const db = connect({ cache: "no-store" });

/**
 * Only for pages with `revalidate`: a no-store read would make them dynamic.
 * Its rows can be as old as the page.
 */
export const pageDb = connect({});

/**
 * Only for what every page reads: the categories of the header and the footer, and
 * the newest products of the 404 page.
 * A no-store read would make every page dynamic, and a read without a rule can
 * stay forever on a page without revalidate.
 */
export const headerDb = connect({ next: { revalidate: 60 } });
