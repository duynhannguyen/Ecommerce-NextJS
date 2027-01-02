import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

/**
 * Every server write to a table that a static page shows. A new write fails
 * this test until it names the file that refreshes the pages, or a reason.
 */
type Writer = { by: string } | { reason: string };
const action = (name: string) => `server/actions/${name}.ts`;
const self = (name: string): Writer => ({ by: action(name) });
const HELD: Writer = { by: action("place-order") };
const RELEASED: Writer = { by: action("set-order-status") };
const SEED: Writer = {
  reason: "Run by hand before the release build, which renders every page.",
};

const RACE: Writer = { reason: "Runs only on a test database." };
const IMPORT: Writer = {
  reason:
    "Run by hand, outside Next. Lists refresh after 60 s; new slugs are not cached.",
};

const WRITERS: Record<string, Writer> = {
  "scripts/lib/race-last-item.ts delete Product x1": RACE,
  "scripts/lib/race-last-item.ts delete productVariants x1": RACE,
  "scripts/lib/race-last-item.ts insert Product x1": RACE,
  "scripts/lib/race-last-item.ts insert productVariants x1": RACE,
  "scripts/lib/seed-catalog.ts insert category x1": SEED,
  "scripts/lib/seed-catalog.ts update Product x2": SEED,
  "scripts/lib/seed-catalog.ts update productVariants x1": SEED,
  "server/actions/delete-banner.ts delete banner x1": self("delete-banner"),
  "server/actions/reorder-banners.ts update banner x1": self("reorder-banners"),
  "server/actions/save-banner.ts insert banner x1": self("save-banner"),
  "server/actions/save-banner.ts update banner x1": self("save-banner"),
  "server/actions/toggle-banner.ts update banner x1": self("toggle-banner"),
  "server/actions/add-discount-code.ts insert discountCode x1":
    self("add-discount-code"),
  "server/actions/create-product.ts insert Product x1": self("create-product"),
  "server/actions/create-product.ts update Product x1": self("create-product"),
  "server/actions/create-variant.ts insert productVariants x1":
    self("create-variant"),
  "server/actions/create-variant.ts update productVariants x1":
    self("create-variant"),
  "server/actions/delete-category.ts delete category x1":
    self("delete-category"),
  "server/actions/delete-code.ts delete discountCode x1": self("delete-code"),
  "server/actions/delete-product.ts delete Product x1": self("delete-product"),
  "server/actions/delete-variant.ts delete productVariants x1":
    self("delete-variant"),
  "server/actions/reorder-categories.ts update category x1":
    self("reorder-categories"),
  "server/actions/save-category.ts insert category x1": self("save-category"),
  "server/actions/save-category.ts update category x1": self("save-category"),
  "server/actions/set-hidden.ts update Product x1": self("set-hidden"),
  "server/actions/set-hidden.ts update productVariants x1": self("set-hidden"),
  "server/actions/set-stock.ts update productVariants x1": self("set-stock"),
  "server/actions/toggle-active-code.ts update discountCode x1":
    self("toggle-active-code"),
  "server/catalog/touch.ts update Product x1": {
    reason: "Only dates a product. Its callers refresh the pages.",
  },
  // Holds and releases. The routes /api/stock and /api/cron refresh too.
  "server/orders/place.ts update discountCode x1": HELD,
  "server/orders/place.ts update productVariants x1": HELD,
  "server/orders/release.ts update discountCode x1": RELEASED,
  "server/orders/release.ts update productVariants x1": RELEASED,
  "server/town/rewards.ts insert discountCode x1": {
    reason: "The code has an owner, so no page of the shop shows it.",
  },
};

const WRITE =
  /\.(insert|update|delete)\(\s*(Product|productVariants|discountCode|category|banner)\s*\)/g;

function writes(): Record<string, number> {
  const found: Record<string, number> = {};
  const files = ["app", "components", "lib", "server", "scripts"].flatMap(
    (dir) =>
      readdirSync(dir, { recursive: true, encoding: "utf8" })
        .map((file) => join(dir, file).replaceAll("\\", "/"))
        .filter((file) => /\.(ts|tsx|mjs)$/.test(file))
  );
  for (const file of files) {
    for (const [, verb, table] of readFileSync(file, "utf8").matchAll(WRITE)) {
      const key = `${file} ${verb} ${table}`;
      found[key] = (found[key] ?? 0) + 1;
    }
  }
  return found;
}

test("mỗi chỗ ghi đều có trang được làm mới, hoặc có lý do", () => {
  const found = Object.entries(writes()).map(
    ([key, count]) => `${key} x${count}`
  );
  expect(found.sort()).toEqual(Object.keys(WRITERS).sort());
});

test.each(Object.entries(WRITERS))("%s làm mới trang", (_, writer) => {
  if ("reason" in writer) return expect(writer.reason).toBeTruthy();
  expect(readFileSync(writer.by, "utf8")).toMatch(/\brevalidate\w*\(/);
});

// A discount code is on the product pages.
test.each(["add-discount-code", "delete-code", "toggle-active-code"])(
  "%s làm mới mọi trang sản phẩm",
  (name) => {
    expect(readFileSync(action(name), "utf8")).toContain(
      'revalidatePath("/product/[slug]", "page")'
    );
  }
);

test("hai route trả hàng đều làm mới trang", () => {
  for (const route of ["stock", "cron/release-orders"]) {
    expect(readFileSync(`app/api/${route}/route.ts`, "utf8")).toContain(
      "revalidateStock("
    );
  }
});
