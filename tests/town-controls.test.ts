// @vitest-environment jsdom
import { createElement } from "react";
import { act } from "react-dom/test-utils";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useControls, type Controls } from "@/components/town/scene/use-controls";
import { useTown } from "@/components/town/store";
import CharacterPicker from "@/components/town/ui/character-picker";
import Joystick from "@/components/town/ui/joystick";
import { basketLevel, parseLook } from "@/lib/town/character";

// No server here: the visitor is a guest.
vi.mock("@/server/actions/enter-town", () => ({
  enterTown: async () => ({ data: { me: null } }),
}));
vi.mock("@/server/actions/town", () => ({}));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root;
let host: HTMLElement;
let controls: Controls;

function Probe({ enabled }: { enabled: boolean }) {
  controls = useControls(enabled).current;
  return createElement("div", null,
    createElement("input", { id: "text" }),
    createElement("button", { id: "button" }));
}
const show = (enabled = true) =>
  act(async () => root.render(createElement(Probe, { enabled })));
const key = (type: "keydown" | "keyup", code: string, init: KeyboardEventInit = {}, target: EventTarget = document.body) =>
  target.dispatchEvent(
    new KeyboardEvent(type, { code, bubbles: true, cancelable: true, ...init }),
  );
const STILL = { x: 0, z: 0 };
const NORTH = { x: 0, z: -1 };

beforeEach(() => {
  localStorage.clear();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

test("giữ W thì đi, thả ra thì dừng", async () => {
  await show();
  key("keydown", "KeyW");
  expect(controls.direction()).toEqual(NORTH);
  key("keyup", "KeyW");
  expect(controls.direction()).toEqual(STILL);
});

test("giữ W rồi cửa sổ mất focus thì dừng", async () => {
  await show();
  key("keydown", "KeyW");
  window.dispatchEvent(new Event("blur"));
  expect(controls.direction()).toEqual(STILL);
});

test("đang giữ W mà mở bảng thì dừng, đóng bảng cũng không tự đi tiếp", async () => {
  await show();
  key("keydown", "KeyW");
  await show(false);
  expect(controls.direction()).toEqual(STILL);
  key("keydown", "KeyD");
  await show(true);
  expect(controls.direction()).toEqual(STILL);
});

test("gõ W trong ô nhập không làm nhân vật đi", async () => {
  await show();
  key("keydown", "KeyW", {}, document.querySelector("#text")!);
  expect(controls.direction()).toEqual(STILL);
});

test("Ctrl+W, Alt+A không phải lệnh đi", async () => {
  await show();
  key("keydown", "KeyW", { ctrlKey: true });
  key("keydown", "KeyA", { altKey: true });
  expect(controls.direction()).toEqual(STILL);
});

test("Q và R xoay góc nhìn, dùng được bằng bàn phím", async () => {
  await show();
  key("keydown", "KeyQ");
  expect(controls.turn()).toBe(1);
  key("keyup", "KeyQ");
  key("keydown", "KeyR");
  expect(controls.turn()).toBe(-1);
});

test("E và Enter tương tác một lần; Enter trên nút là của nút", async () => {
  await show();
  key("keydown", "KeyE");
  key("keydown", "KeyE", { repeat: true });
  key("keydown", "Enter");
  expect(controls.interact).toBe(2);
  key("keydown", "Enter", {}, document.querySelector("#button")!);
  expect(controls.interact).toBe(2);
});

test("bấm phím đi thì bỏ chỗ đang đi tới bằng chuột", async () => {
  await show();
  controls.target = { x: 5, z: 5 };
  key("keydown", "KeyW");
  expect(controls.target).toBeNull();
});

const pointer = (type: string, x: number, y: number) =>
  Object.assign(new MouseEvent(type, { bubbles: true, clientX: x, clientY: y }), {
    pointerId: 1,
  });
test.each(["pointerup", "pointercancel"])(
  "cần điều khiển: %s thì về giữa",
  async (end) => {
    const stick = { x: 0, z: 0 };
    await act(async () =>
      root.render(
        createElement(Joystick, {
          onMove: (value: typeof stick) => Object.assign(stick, value),
        }),
      ),
    );
    const pad = host.querySelector<HTMLElement>("[data-joystick]")!;
    pad.setPointerCapture = () => {};
    pad.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 128, height: 128 }) as DOMRect;
    await act(async () => pad.dispatchEvent(pointer("pointerdown", 64, 64)));
    await act(async () => pad.dispatchEvent(pointer("pointermove", 400, 64)));
    expect(stick).toEqual({ x: 1, z: 0 });
    await act(async () => pad.dispatchEvent(pointer(end, 400, 64)));
    expect(stick).toEqual(STILL);
  },
);

test("giá trị lạ thành người mặc áo xanh; giỏ đầy theo số món", () => {
  const first = { character: "person", outfit: "blue" };
  expect(parseLook("dragon:gold")).toEqual(first);
  expect(parseLook(null)).toEqual(first);
  expect(parseLook("cat:rose")).toEqual({ character: "cat", outfit: "rose" });
  expect([0, 1, 2, 3, 5, 6, 99].map(basketLevel)).toEqual([0, 1, 1, 2, 2, 3, 3]);
});

test("chọn nhân vật và màu bằng nhóm radio, và nhớ lựa chọn", async () => {
  await act(async () => root.render(createElement(CharacterPicker)));
  const legends = Array.from(host.querySelectorAll("legend"));
  expect(legends.map((l) => l.textContent)).toEqual(["Nhân vật", "Màu áo, khăn"]);
  const radio = (label: string) =>
    Array.from(host.querySelectorAll("label"))
      .find((element) => element.textContent === label)!
      .querySelector("input")!;
  await act(async () => radio("Mèo").click());
  await act(async () => radio("Hồng").click());
  expect(useTown.getState().look).toEqual({ character: "cat", outfit: "rose" });
  expect(localStorage.getItem("town-character")).toBe("cat:rose");
  expect(radio("Mèo").checked).toBe(true);
});
