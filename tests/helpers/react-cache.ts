import { vi } from "vitest";

// Pages use React.cache. Only the React that Next.js bundles has it, so tests
// get one that keeps nothing.
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));
