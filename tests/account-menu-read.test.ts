import { renderToStaticMarkup } from "react-dom/server";
import type { ReactElement } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

// There is no DOM test library here. The menu has one state and one effect, so
// the test holds them and calls the component as a function.
const hooks = vi.hoisted(() => ({
  state: undefined as unknown,
  effect: undefined as undefined | (() => () => void),
}));
vi.mock("react", async (actual) => ({
  ...(await actual<typeof import("react")>()),
  useState: () => [
    hooks.state,
    (next: unknown) => {
      hooks.state = typeof next === "function" ? next(hooks.state) : next;
    },
  ],
  useEffect: (effect: () => () => void) => {
    hooks.effect = effect;
  },
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({}),
}));
const getSession = vi.hoisted(() => vi.fn());
vi.mock("next-auth/react", () => ({ getSession, signOut: vi.fn() }));

import AccountMenu, { refreshAccount } from "@/components/navigation/account-menu";

let stop: (() => void) | undefined;
const mount = () => {
  AccountMenu();
  stop = hooks.effect!();
};

beforeEach(() => {
  hooks.state = undefined;
  getSession.mockReset();
  vi.stubGlobal("window", new EventTarget());
});
afterEach(() => {
  stop?.();
  vi.unstubAllGlobals();
});

test("đọc phiên thất bại thì hiện Đăng nhập", async () => {
  getSession.mockRejectedValue(new Error("mạng lỗi"));
  mount();
  await vi.waitFor(() => expect(hooks.state).toBeNull());

  const html = renderToStaticMarkup(AccountMenu());
  expect(html).toContain("Đăng nhập");
  expect(html).not.toContain("animate-pulse");
});

test("refreshAccount() đọc phiên lại", async () => {
  getSession
    .mockResolvedValueOnce({ user: { name: "Cũ" } })
    .mockResolvedValue({ user: { name: "Mới" } });
  mount();
  await vi.waitFor(() => expect(hooks.state).toMatchObject({ name: "Cũ" }));

  refreshAccount();
  await vi.waitFor(() => expect(hooks.state).toMatchObject({ name: "Mới" }));
  expect(getSession).toHaveBeenCalledTimes(2);
  const menu = AccountMenu() as ReactElement<{ children: ReactElement }>;
  expect(menu.props.children.props).toMatchObject({ user: { name: "Mới" } });
});
