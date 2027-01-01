import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

const read = (path: string) => readFileSync(path, "utf8");

describe("keyboard and reduced motion", () => {
  // Sonner sends the focus back when Tab leaves a toast. Between the header and
  // the page that is a trap for as long as the toast shows.
  test("the toaster is after the page in the tab order", () => {
    const layout = read("app/layout.tsx");
    expect(layout.indexOf("<Toaster")).toBeGreaterThan(
      layout.indexOf("<Footer"),
    );
  });

  test("menus, popovers and dialogs do not slide with reduced motion", () => {
    expect(read("app/globals.css")).toMatch(
      /prefers-reduced-motion: reduce\) \{\s*\[data-state\],\s*\[data-side\] \{\s*animation-duration: 1ms !important;/,
    );
  });

  test("the account menu icons move only with motion allowed", () => {
    const moves = read("components/navigation/user-button.tsx").match(
      /\S*group-hover:\S*(translate|rotate|scale)\S*/g,
    )!;
    expect(moves).toHaveLength(4);
    for (const name of moves) expect(name).toContain("motion-safe:");
  });

  test("a short category name and a breadcrumb link are 44px to touch", () => {
    for (const links of ["category-nav", "footer"]) {
      expect(read(`components/layout/${links}.tsx`)).toContain("min-w-11");
    }
    for (const page of [
      "app/categories/[slug]/page.tsx",
      "app/product/[slug]/page.tsx",
      "components/product/product-facts.tsx",
    ]) {
      expect(read(page)).toContain("-my-[13px]");
    }
  });
});
