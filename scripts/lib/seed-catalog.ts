import { and, asc, eq, isNull } from "drizzle-orm";
import { slugify, stripAccents, uniqueSlug } from "@/lib/slug";
import type { Db } from "@/server/db-types";
import {
  Product,
  category,
  productVariants,
  variantsTags,
} from "@/server/schema";
import {
  CATEGORIES,
  LABEL_OVERRIDES,
  PRODUCT_FACTS,
  PRODUCT_WARNINGS,
  suggestLabel,
} from "../catalog-seed-data";
import { neonHost, Refusal } from "./guard";

export function readSeedConfig(
  args: string[],
  env: Record<string, string | undefined>,
) {
  const unknown = args.find((arg) => arg !== "--apply");
  if (unknown !== undefined) {
    throw new Refusal(`Tham số lạ: ${unknown}. Chỉ nhận --apply.`);
  }
  const url = env.MIGRATE_URL;
  if (!url) throw new Refusal("Thiếu biến MIGRATE_URL.");
  return {
    url,
    host: neonHost(url, "MIGRATE_URL"),
    apply: args.includes("--apply"),
  };
}

const FACTS = ["author", "publisher", "brand"] as const;

/** One write of the plan. It returns the rows that it changed. */
type Write = () => Promise<unknown[]>;

type TagRow = { id: number; variantId: number; tag: string };

/**
 * The tag to keep if the two say the same, else null. "ki nang" repeats
 * "kĩ năng", but "má" does not repeat "mã": two accents are two words.
 */
function betterTag(first: string, second: string): string | null {
  const [a, b] = [first.toLowerCase(), second.toLowerCase()];
  if (a === b) return first;
  if (stripAccents(a) === b) return first;
  if (stripAccents(b) === a) return second;
  return null;
}

/** Trims each tag, and finds the ones that repeat a tag of the same variant. */
function planTags(rows: TagRow[]) {
  const kept: (TagRow & { to: string })[] = [];
  const removed: (TagRow & { keeps: string | null })[] = [];
  for (const row of rows) {
    const to = row.tag.normalize("NFC").replace(/\s+/g, " ").trim();
    if (!to) {
      removed.push({ ...row, keeps: null });
      continue;
    }
    const twin = kept.findIndex(
      (tag) =>
        tag.variantId === row.variantId && betterTag(tag.to, to) !== null,
    );
    if (twin === -1) kept.push({ ...row, to });
    else if (betterTag(kept[twin].to, to) === kept[twin].to) {
      removed.push({ ...row, keeps: kept[twin].to });
    } else {
      removed.push({ ...kept[twin], keeps: to });
      kept[twin] = { ...row, to };
    }
  }
  return { removed, renamed: kept.filter((tag) => tag.to !== tag.tag) };
}

/**
 * Fills the new catalog fields that are still empty. Each write checks that
 * again, so a second run, also after a half finished one, is safe.
 */
export async function seedCatalog(
  d: { db: Db; print: (line: string) => void },
  { apply }: { apply: boolean },
): Promise<{ planned: number; changed: number }> {
  const { db, print } = d;
  const categories = await db.select().from(category);
  const products = await db.select().from(Product).orderBy(asc(Product.id));
  const variants = await db
    .select()
    .from(productVariants)
    .orderBy(asc(productVariants.id));
  const tags = await db
    .select()
    .from(variantsTags)
    .orderBy(asc(variantsTags.id));

  // A category that the owner renamed or gave another slug is not made again.
  const found = CATEGORIES.map(
    (data) =>
      categories.find((row) => row.slug === data.slug) ??
      categories.find((row) => row.name === data.name),
  );
  const newCategories = CATEGORIES.flatMap((data, order) =>
    found[order] ? [] : [{ data, order }],
  );

  const taken = new Set(products.flatMap((row) => (row.slug ? [row.slug] : [])));
  const rows = products.map((product) => {
    let slug = product.slug;
    if (slug === null) {
      slug = uniqueSlug(slugify(product.title), taken);
      taken.add(slug);
    }
    const data = CATEGORIES.find((c) => c.productIds.includes(product.id));
    const existing = categories.find((row) => row.id === product.categoryId);
    const facts = PRODUCT_FACTS[product.id] ?? {};
    return {
      product,
      slug,
      data,
      categoryName:
        existing?.name ??
        (data && (found[CATEGORIES.indexOf(data)]?.name ?? data.name)),
      facts: {
        author: product.author ?? facts.author,
        publisher: product.publisher ?? facts.publisher,
        brand: product.brand ?? facts.brand,
      },
    };
  });

  const labels = variants.map((variant) => ({
    variant,
    label:
      variant.label ??
      LABEL_OVERRIDES[variant.id] ??
      suggestLabel(
        products.find((row) => row.id === variant.productId)!.title,
        variant.productType,
      ),
  }));

  print("id | sản phẩm | slug | danh mục | tác giả | NXB | thương hiệu");
  for (const { product, slug, categoryName, facts } of rows) {
    print(
      [
        product.id,
        product.title,
        slug,
        categoryName ?? "-",
        ...FACTS.map((fact) => facts[fact] ?? "-"),
      ].join(" | "),
    );
  }
  print("");
  print("id | tên cũ | label");
  for (const { variant, label } of labels) {
    print(`${variant.id} | ${variant.productType.trim()} | ${label}`);
  }

  // JSON.stringify shows the tabs and spaces that go away.
  const { removed, renamed } = planTags(tags);
  print("");
  for (const { variantId, tag, keeps } of removed) {
    const why = keeps === null ? "rỗng" : `trùng với ${JSON.stringify(keeps)}`;
    print(`Xóa tag của phân loại ${variantId}: ${JSON.stringify(tag)} (${why})`);
  }
  for (const { variantId, tag, to } of renamed) {
    print(`Sửa tag của phân loại ${variantId}: ${JSON.stringify(tag)} → ${JSON.stringify(to)}`);
  }

  const ids = new Set(products.map((row) => row.id));
  for (const id of CATEGORIES.flatMap((c) => c.productIds)) {
    if (!ids.has(id)) print(`Cảnh báo: không có sản phẩm ${id} trong database.`);
  }
  for (const { product, data, facts } of rows) {
    const name = `sản phẩm ${product.id} (${product.title})`;
    if (!data && product.categoryId === null) {
      print(`Cảnh báo: ${name} chưa có danh mục.`);
    }
    if (PRODUCT_WARNINGS[product.id] && !facts.author) {
      print(`Cảnh báo: ${name}: ${PRODUCT_WARNINGS[product.id]}`);
    }
  }

  // The writes. Categories come first: products point to them.
  const categoryIds = new Map(
    CATEGORIES.map((data, i) => [data.slug, found[i]?.id]),
  );
  const changedProducts = new Set<number>();
  const writes: Write[] = [];

  for (const { data, order } of newCategories) {
    const { productIds, ...values } = data;
    writes.push(async () => {
      const [row] = await db
        .insert(category)
        .values({ ...values, order })
        .returning({ id: category.id });
      categoryIds.set(data.slug, row.id);
      return [row];
    });
  }

  for (const { product, slug, data, facts } of rows) {
    const fill = (
      empty: (typeof Product)["slug" | "categoryId" | "author" | "publisher" | "brand"],
      values: () => Partial<typeof Product.$inferInsert>,
    ) =>
      writes.push(async () => {
        const written = await db
          .update(Product)
          .set(values())
          .where(and(eq(Product.id, product.id), isNull(empty)))
          .returning({ id: Product.id });
        if (written.length) changedProducts.add(product.id);
        return written;
      });

    if (product.slug === null) fill(Product.slug, () => ({ slug }));
    if (product.categoryId === null && data) {
      fill(Product.categoryId, () => ({
        categoryId: categoryIds.get(data.slug),
      }));
    }
    for (const fact of FACTS) {
      if (product[fact] === null && facts[fact]) {
        fill(Product[fact], () => ({ [fact]: facts[fact] }));
      }
    }
  }

  const productOf = new Map(variants.map((row) => [row.id, row.productId]));
  /** A variant or tag write also changes the page of its product. */
  const onVariant = (variantId: number, write: Write) =>
    writes.push(async () => {
      const written = await write();
      if (written.length) changedProducts.add(productOf.get(variantId)!);
      return written;
    });

  for (const { variant, label } of labels) {
    if (variant.label !== null) continue;
    onVariant(variant.id, () =>
      db
        .update(productVariants)
        .set({ label })
        .where(
          and(eq(productVariants.id, variant.id), isNull(productVariants.label)),
        )
        .returning({ id: productVariants.id }),
    );
  }
  for (const { id, variantId, tag } of removed) {
    onVariant(variantId, () =>
      db
        .delete(variantsTags)
        .where(and(eq(variantsTags.id, id), eq(variantsTags.tag, tag)))
        .returning({ id: variantsTags.id }),
    );
  }
  for (const { id, variantId, tag, to } of renamed) {
    onVariant(variantId, () =>
      db
        .update(variantsTags)
        .set({ tag: to })
        .where(and(eq(variantsTags.id, id), eq(variantsTags.tag, tag)))
        .returning({ id: variantsTags.id }),
    );
  }

  const planned = writes.length;
  if (!apply) {
    print(`Xem trước: ${planned} thay đổi. Chưa ghi gì. Thêm --apply để ghi.`);
    return { planned, changed: 0 };
  }

  let changed = 0;
  for (const write of writes) changed += (await write()).length;
  for (const id of Array.from(changedProducts)) {
    await db
      .update(Product)
      .set({ updated: new Date() })
      .where(eq(Product.id, id));
  }
  print(`Đã ghi: ${changed} thay đổi.`);
  return { planned, changed };
}
