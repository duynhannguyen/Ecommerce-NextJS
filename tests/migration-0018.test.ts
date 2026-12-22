import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { unaccent } from "@electric-sql/pglite/contrib/unaccent";
import { expect, test } from "vitest";

const folder = fileURLToPath(new URL("../server/migrations/", import.meta.url));
const journal: { entries: { tag: string }[] } = JSON.parse(
  readFileSync(`${folder}meta/_journal.json`, "utf8"),
);
const sqlOf = (tag: string) => readFileSync(`${folder}${tag}.sql`, "utf8");

test("0018 chạy trên database đã có sản phẩm và tự tạo extension", async () => {
  // No CREATE EXTENSION here: the migration has to do it.
  const client = new PGlite({ extensions: { unaccent, pg_trgm } });
  const tags = journal.entries.map((entry) => entry.tag);
  const target = tags.indexOf("0018_catalog");
  expect(target).toBe(18);
  for (const tag of tags.slice(0, target)) await client.exec(sqlOf(tag));
  await client.exec(`
    INSERT INTO product (id, title, description, price) VALUES
      (1, 'a', 'b', 26000), (2, 'c', 'd', 26000);
    INSERT INTO "productVariants" (id, color, "productType", "productId") VALUES (1, '#000', 'a', 1);
  `);

  await client.exec(sqlOf(tags[target]));

  // Old rows have no slug, and two empty slugs do not collide.
  const { rows } = await client.query(
    `SELECT slug, "categoryId", updated IS NOT NULL AS dated FROM product`,
  );
  expect(rows).toEqual(
    Array(2).fill({ slug: null, categoryId: null, dated: true }),
  );
  await client.query(`SELECT unaccent('Sổ'), similarity('a', 'b')`);
  await client.exec(`
    INSERT INTO category (id, name, slug, color) VALUES (1, 'Sổ', 'so', 'pink');
    UPDATE product SET "categoryId" = 1 WHERE id = 1;
  `);
  await expect(client.exec("DELETE FROM category")).rejects.toThrow(
    /foreign key/,
  );
  await client.close();
});
