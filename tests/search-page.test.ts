import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";

vi.mock("@/server", () => ({ db: {} }));
vi.mock("@/server/catalog/search", () => ({
  searchWithMatch: vi.fn(async () => {
    throw new Error("no database");
  }),
}));

test("a failed search says so and offers a full reload", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { default: SearchPage } = await import("@/app/tim-kiem/page");

  const html = renderToStaticMarkup(
    await SearchPage({ searchParams: { q: "bút bi" } })
  );

  expect(html).toContain("Chưa tìm được, thử lại");
  expect(html).toContain(`href="/tim-kiem?q=${encodeURIComponent("bút bi")}"`);
});
