"use server";

import { eq, max, ne } from "drizzle-orm";
import { slugify } from "@/lib/slug";
import { CategorySchema } from "@/types/category-schema";
import { db } from "..";
import { revalidateCategory } from "../catalog/revalidate";
import { withFreeSlug } from "../catalog/slugs";
import { adminAction } from "../safe-action";
import { category } from "../schema";

/** Slugs of the other categories. */
async function takenSlugs(exceptId?: number) {
  const rows = await db
    .select({ slug: category.slug })
    .from(category)
    .where(exceptId ? ne(category.id, exceptId) : undefined);
  return new Set(rows.map((row) => row.slug));
}

const nameKey = (name: string) => name.normalize("NFC").trim().toLowerCase();

/** Accents count: "Sách" and "Sach" are two names. */
async function isNameTaken(name: string, exceptId?: number) {
  const rows = await db
    .select({ name: category.name })
    .from(category)
    .where(exceptId ? ne(category.id, exceptId) : undefined);
  return rows.some((row) => nameKey(row.name) === nameKey(name));
}

const NAME_TAKEN = "Đã có danh mục tên này.";

const saveCategory = adminAction
  .schema(CategorySchema)
  .action(async ({ parsedInput: { id, slug: typed, ...values } }) => {
    const manual = typed?.trim();

    if (id) {
      const [current] = await db
        .select({ slug: category.slug })
        .from(category)
        .where(eq(category.id, id));
      if (!current) return { error: "Không tìm thấy danh mục này." };
      if (await isNameTaken(values.name, id)) return { error: NAME_TAKEN };

      const update = (slug?: string) =>
        db
          .update(category)
          .set({ ...values, slug })
          .where(eq(category.id, id))
          .returning({ slug: category.slug });
      const [saved] = manual
        ? await withFreeSlug(slugify(manual), () => takenSlugs(id), update)
        : await update();
      if (!saved) return { error: "Không tìm thấy danh mục này." };
      await revalidateCategory(db, id, current.slug, saved.slug);
      return { success: `Đã lưu danh mục ${values.name}.` };
    }

    if (await isNameTaken(values.name)) return { error: NAME_TAKEN };
    const [last] = await db
      .select({ order: max(category.order) })
      .from(category);
    const [created] = await withFreeSlug(
      slugify(manual || values.name),
      () => takenSlugs(),
      (slug) =>
        db
          .insert(category)
          .values({ ...values, slug, order: (last.order ?? -1) + 1 })
          .returning({ id: category.id, slug: category.slug })
    );
    await revalidateCategory(db, created.id, created.slug);
    return { success: `Đã tạo danh mục ${values.name}.` };
  });

export { saveCategory };
