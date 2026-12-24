import { toast } from "sonner";
import { GENERIC_ERROR } from "./generic-error";

type ActionResult = {
  data?: { success?: string; error?: string };
  serverError?: string;
};

/**
 * Calls the action directly: it can remove the row that started it, and the
 * callbacks of useAction would then not run, so the loading message would stay.
 */
export async function runWithToast(
  loading: string,
  action: () => Promise<ActionResult | undefined>
) {
  const id = toast.loading(loading);
  try {
    const result = await action();
    if (result?.data?.success) {
      toast.success(result.data.success, { id });
      return;
    }
    toast.error(
      result?.data?.error ?? result?.serverError ?? GENERIC_ERROR,
      { id }
    );
  } catch {
    toast.error(GENERIC_ERROR, { id });
  }
}
