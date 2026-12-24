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
    // Each PGlite test applies every migration: slow when files run together.
    testTimeout: 20_000,
    include: ["tests/**/*.test.ts"],
    setupFiles: ["tests/helpers/react-cache.ts"],
  },
});
