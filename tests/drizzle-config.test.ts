import { afterEach, beforeEach, expect, test, vi } from "vitest";

// The real file must not load .env.local here.
vi.mock("dotenv", () => ({ config: vi.fn() }));

const argv = process.argv;
let logs: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.resetModules();
  logs = vi.spyOn(console, "log").mockImplementation(() => {});
});
afterEach(() => {
  process.argv = argv;
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

const load = (command: string, url: string) => {
  process.argv = ["node", "drizzle-kit", command];
  vi.stubEnv("MIGRATE_URL", url);
  return import("../drizzle.config");
};

test("migrate in ra host, không in user hay mật khẩu", async () => {
  await load("migrate", "postgresql://someone:secretpw@ep-x.neon.test/shop");
  expect(logs.mock.calls).toEqual([["Migrate host: ep-x.neon.test"]]);
});

test("URL hỏng: báo lỗi mà không lặp lại giá trị", async () => {
  await expect(load("migrate", "secretpw")).rejects.toThrow(
    /^MIGRATE_URL không phải URL database hợp lệ\.$/
  );
});

test("lệnh chỉ đọc file thì không in gì", async () => {
  await load("generate", "postgresql://u:p@ep-x.neon.test/shop");
  expect(logs).not.toHaveBeenCalled();
});
