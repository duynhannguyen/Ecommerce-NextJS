import "server-only";
import { uniqueSlug } from "@/lib/slug";
import { ActionError } from "../safe-action";

const SLUG_CONSTRAINTS = ["product_slug_unique", "category_slug_unique"];

function isSlugTaken(error: unknown) {
  const { code, constraint } = (error ?? {}) as {
    code?: string;
    constraint?: string;
  };
  return code === "23505" && SLUG_CONSTRAINTS.includes(constraint ?? "");
}

/**
 * Writes a row with the first free slug. Another admin can take that slug
 * between the read and the write, so the unique index has the last word.
 */
export async function withFreeSlug<T>(
  base: string,
  taken: () => Promise<Set<string>>,
  write: (slug: string) => Promise<T>
): Promise<T> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await write(uniqueSlug(base, await taken()));
    } catch (error) {
      if (!isSlugTaken(error)) throw error;
    }
  }
  throw new ActionError(
    "Đường dẫn này vừa có người dùng. Bạn bấm lưu lại nhé."
  );
}
