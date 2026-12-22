import { expect, test } from "vitest";
import { Product } from "@/server/schema";
import { createTestDb } from "./helpers/db";

test("chạy đủ migration và rollback được", async () => {
  const { db, tx, close } = await createTestDb();
  await expect(
    tx(async (t) => {
      await t.insert(Product).values({ title: "a", description: "b", price: 1 });
      throw new Error("rb");
    })
  ).rejects.toThrow("rb");
  expect(await db.select().from(Product)).toHaveLength(0);
  await close();
});
