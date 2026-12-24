import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { unaccent } from "@electric-sql/pglite/contrib/unaccent";
import { expect, test } from "vitest";

const folder = fileURLToPath(new URL("../server/migrations/", import.meta.url));
const journal: { entries: { tag: string }[] } = JSON.parse(
  readFileSync(`${folder}meta/_journal.json`, "utf8")
);
const sqlOf = (tag: string) => readFileSync(`${folder}${tag}.sql`, "utf8");

test("0017 chạy được trên database đã có đơn cũ", async () => {
  const client = new PGlite({ extensions: { unaccent, pg_trgm } });
  await client.exec(
    "CREATE EXTENSION IF NOT EXISTS unaccent; CREATE EXTENSION IF NOT EXISTS pg_trgm;"
  );
  const tags = journal.entries.map((entry) => entry.tag);
  const target = tags.indexOf("0017_orders_stock");
  expect(target).toBe(17);
  for (const tag of tags.slice(0, target)) await client.exec(sqlOf(tag));

  // Two "pending" orders of one user must not collide with the new index.
  await client.exec(`
    INSERT INTO "user" (id, email) VALUES ('old', 'old@example.com');
    INSERT INTO product (id, title, description, price) VALUES (1, 'a', 'b', 26000);
    INSERT INTO "productVariants" (id, color, "productType", "productId") VALUES (1, '#000', 'a', 1);
    INSERT INTO orders (id, "userId", total, status) VALUES
      (1, 'old', 26000, 'succeeded'), (2, 'old', 26000, 'pending'), (3, 'old', 26000, 'pending');
    INSERT INTO "orderProduct" (quantity, "productVariantId", "productId", "orderId") VALUES
      (1, 1, 1, 1), (2, 1, 1, 2);
  `);

  await client.exec(sqlOf(tags[target]));

  const { rows: oldOrders } = await client.query(
    `SELECT amount, "discountAmount", "couponHeld", status FROM orders ORDER BY id`
  );
  expect(oldOrders).toHaveLength(3);
  expect(oldOrders[0]).toEqual({
    amount: null,
    discountAmount: 0,
    couponHeld: false,
    status: "succeeded",
  });
  const { rows: items } = await client.query(
    `SELECT "unitPrice", "reservedQuantity" FROM "orderProduct" ORDER BY id`
  );
  expect(items).toEqual([
    { unitPrice: null, reservedQuantity: 0 },
    { unitPrice: null, reservedQuantity: 0 },
  ]);
  const { rows: variants } = await client.query(
    `SELECT stock, hidden FROM "productVariants"`
  );
  expect(variants).toEqual([{ stock: null, hidden: false }]);
  await client.close();
});
