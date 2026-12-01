import { afterEach, expect, it, vi } from "vitest";
import { InputManager } from "../src/input/InputManager";
import { canoePaddles } from "../src/levels/world-05/SellaRiver";

afterEach(() => vi.unstubAllGlobals());

it("rows and brakes with three arrows in every press order, including repeats and release", () => {
  const target = new EventTarget();
  vi.stubGlobal("window", target);
  const input = new InputManager();
  const key = (type: string, code: string) =>
    target.dispatchEvent(Object.assign(new Event(type), { code }));
  try {
    for (const [direction, power] of [["ArrowUp", 1], ["ArrowDown", -1]] as const) {
      for (const order of [
        [direction, "ArrowLeft", "ArrowRight"], [direction, "ArrowRight", "ArrowLeft"],
        ["ArrowLeft", direction, "ArrowRight"], ["ArrowRight", direction, "ArrowLeft"],
        ["ArrowLeft", "ArrowRight", direction], ["ArrowRight", "ArrowLeft", direction],
      ]) {
        input.reset();
        for (const code of order) { key("keydown", code); input.update(); }
        key("keydown", direction); // Native key repeat must preserve both paddles.
        input.update();
        const axis = input.getAxis();
        expect(canoePaddles(axis.horizontal, axis.vertical, axis.bothPaddles))
          .toEqual({ left: power, right: power });
        key("keyup", "ArrowRight"); input.update();
        expect(canoePaddles(axis.horizontal, axis.vertical, axis.bothPaddles))
          .toEqual({ left: power, right: 0 });
        target.dispatchEvent(new Event("blur")); input.update();
        expect(canoePaddles(axis.horizontal, axis.vertical, axis.bothPaddles))
          .toEqual({ left: 0, right: 0 });
      }
    }
  } finally { input.destroy(); }
});

it("maps every arrow combination exactly like WASD, including Shift and missing code", () => {
  const target = new EventTarget();
  vi.stubGlobal("window", target);
  const input = new InputManager();
  const arrows = ["ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"];
  const wasd = ["KeyW", "KeyA", "KeyS", "KeyD"];
  const sample = (keys: string[], noCode = false, shift = false) => {
    input.reset();
    if (shift) target.dispatchEvent(Object.assign(new Event("keydown"), { code: "ShiftLeft" }));
    for (const code of keys)
      target.dispatchEvent(Object.assign(new Event("keydown"), { code: noCode ? "" : code, key: code }));
    input.update();
    const axis = input.getAxis();
    return { ...axis, paddles: canoePaddles(axis.horizontal, axis.vertical, axis.bothPaddles) };
  };
  try {
    for (let mask = 0; mask < 16; mask++) {
      const selected = (keys: string[]) => keys.filter((_, index) => mask & (1 << index));
      const expected = sample(selected(wasd));
      expect(sample(selected(arrows))).toEqual(expected);
      expect(sample(selected(arrows), true)).toEqual(expected);
      expect(sample(selected(arrows), false, true)).toEqual(expected);
    }
    expect(sample(["ArrowUp"]).paddles).toEqual({ left: 0, right: 0 });
    expect(sample(["ArrowDown"]).paddles).toEqual({ left: 0, right: 0 });
    expect(sample(["ArrowUp", "ArrowLeft", "ArrowRight"]).paddles).toEqual({ left: 1, right: 1 });
    expect(sample(["ArrowDown", "ArrowLeft", "ArrowRight"]).paddles).toEqual({ left: -1, right: -1 });
  } finally { input.destroy(); }
});
