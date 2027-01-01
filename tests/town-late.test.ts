// @vitest-environment jsdom
import { createElement } from "react";
import { act } from "react-dom/test-utils";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useLate } from "@/components/town/use-late";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root;
let seen: string | null;
const onFail = vi.fn();

function Probe({ load, wanted }: { load(): Promise<string>; wanted: boolean }) {
  seen = useLate(load, wanted, onFail);
  return null;
}
const show = (load: () => Promise<string>, wanted: boolean) =>
  act(async () => root.render(createElement(Probe, { load, wanted })));

beforeEach(() => {
  onFail.mockReset();
  root = createRoot(document.createElement("div"));
});
afterEach(() => act(async () => root.unmount()));

test("phần trong tiệm tải sẵn khi khách còn ở ngoài phố, và chỉ một lần", async () => {
  const load = vi.fn(async () => "tiệm");
  await show(load, false);
  expect(seen).toBe("tiệm");
  await show(load, true);
  expect(load).toHaveBeenCalledTimes(1);
});

test("tải trước bị lỗi thì im lặng, và vào tiệm sẽ thử lại", async () => {
  const load = vi
    .fn<() => Promise<string>>()
    .mockRejectedValueOnce(new Error("mất mạng"))
    .mockResolvedValue("tiệm");
  await show(load, false);
  expect(seen).toBeNull();
  expect(onFail).not.toHaveBeenCalled();
  await show(load, true);
  expect(seen).toBe("tiệm");
});

test("đã vào tiệm mà vẫn lỗi thì báo đúng một lần", async () => {
  const load = vi.fn(async (): Promise<string> => {
    throw new Error("mất mạng");
  });
  await show(load, true);
  expect(seen).toBeNull();
  expect(onFail).toHaveBeenCalledTimes(1);
});
