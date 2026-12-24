import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";

const script = resolve("scripts/clear-fetch-cache.mjs");
let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "fetch-cache-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const run = () => execFileSync(process.execPath, [script], { cwd: dir });
const file = (path: string) => {
  mkdirSync(join(dir, path, ".."), { recursive: true });
  writeFileSync(join(dir, path), "x");
  return join(dir, path);
};

test("xóa các kết quả đọc đã lưu, giữ phần còn lại của cache", () => {
  const row = file(".next/cache/fetch-cache/abc");
  const webpack = file(".next/cache/webpack/pack");

  run();

  expect(existsSync(row)).toBe(false);
  expect(existsSync(join(dir, ".next/cache/fetch-cache"))).toBe(false);
  expect(existsSync(webpack)).toBe(true);
});

test("chưa build lần nào thì không lỗi", () => {
  expect(run).not.toThrow();
});
