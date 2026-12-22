import "server-only";
import { uniqueSlug } from "@/lib/slug";
import { ActionError } from "../safe-action";

const isUniqueError = (error: unknown) =>
  (error as { code?: string } | null)?.code === "23505";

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
      if (!isUniqueError(error)) throw error;
    }
  }
  throw new ActionError(
    "Đường dẫn này vừa có người dùng. Bạn bấm lưu lại nhé."
  );
}
