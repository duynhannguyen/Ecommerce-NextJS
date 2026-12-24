import { afterEach, expect, test, vi } from "vitest";

// The root layout without its fonts, header and footer, which need Next.js.
vi.mock("@/app/fonts", () => ({
  bodyFont: { variable: "" },
  displayFont: { variable: "" },
}));
vi.mock("@/components/layout/header", () => ({ default: () => null }));
vi.mock("@/components/layout/footer", () => ({ default: () => null }));

afterEach(() => vi.unstubAllEnvs());

async function rootMetadata(vercelEnv: string) {
  vi.stubEnv("VERCEL_ENV", vercelEnv);
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://x.vn");
  vi.resetModules();
  return (await import("@/app/layout")).metadata;
}

test("bản preview không được lập chỉ mục", async () => {
  expect((await rootMetadata("preview")).robots).toEqual({
    index: false,
    follow: false,
  });
});

test("bản production không đặt robots", async () => {
  expect(await rootMetadata("production")).not.toHaveProperty("robots");
});
