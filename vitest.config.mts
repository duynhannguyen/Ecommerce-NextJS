import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const path = (relative: string) =>
  fileURLToPath(new URL(relative, import.meta.url));

export default defineConfig({
  // tsconfig keeps JSX for Next.js. Tests that import components need it built.
  oxc: { jsx: { runtime: "automatic" } },
  resolve: {
    alias: {
      "@": path("./"),
      "server-only": path("./tests/helpers/server-only.ts"),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
