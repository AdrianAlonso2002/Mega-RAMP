import { afterEach, expect, it, vi } from "vitest";
import { bindMenuPortraits } from "../src/ui/MenuPortraits";
import { SpriteTextures } from "../src/rendering/SpriteTextures";
vi.mock("../src/rendering/SpriteTextures", () => ({
  SpriteTextures: {
    getCharacterAvatarCanvas: vi.fn(),
    prepareCharacterAvatar: vi.fn(),
  },
}));
class Element extends EventTarget {
  dataset: Record<string, string> = {};
  tabIndex = -1;
  classes = new Set<string>();
  classList = {
    add: (s: string) => this.classes.add(s),
    remove: (s: string) => this.classes.delete(s),
    contains: (s: string) => this.classes.has(s),
  };
  child: unknown;
  face?: Element;
  shell?: Element;
  orbit = false;
  replaceChildren(...children: unknown[]) {
    this.child = children[0];
  }
  hasAttribute() {
    return this.orbit;
  }
  querySelector(selector: string) {
    return selector === ".title-ball-face" ? this.face : this.shell;
  }
}
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
it("prepares happy variants before disclosure and never swaps to an unfinished portrait on tap", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("document", { documentElement: { dataset: {} } });
  vi.stubGlobal("window", { matchMedia: () => ({ matches: true }) });
  const pending = new Map<string, (value: HTMLCanvasElement) => void>();
  vi.mocked(SpriteTextures.getCharacterAvatarCanvas).mockReturnValue({
    kind: "initial-normal",
  } as unknown as HTMLCanvasElement);
  vi.mocked(SpriteTextures.prepareCharacterAvatar).mockImplementation(
    (_id, size, _skin, state) =>
      new Promise((resolve) => pending.set(size + ":" + state, resolve)),
  );
  const orbit = new Element(),
    selected = new Element(),
    label = new Element();
  orbit.orbit = true;
  orbit.dataset = { orbitChar: "adri", orbitSkin: "normal" };
  selected.dataset = { character: "adri", skin: "normal" };
  orbit.face = new Element();
  orbit.shell = new Element();
  selected.face = new Element();
  const root = {
    querySelectorAll: (selector: string) =>
      selector.startsWith("[data-orbit-char]") ? [orbit, selected] : [label],
  } as unknown as HTMLElement;
  const binding = bindMenuPortraits(root);
  orbit.dispatchEvent(new Event("click"));
  selected.dispatchEvent(new Event("click"));
  label.dispatchEvent(new Event("click"));
  expect(orbit.face.child).toEqual({ kind: "initial-normal" });
  expect(selected.face.child).toEqual({ kind: "initial-normal" });
  expect(label.classes.has("is-tap-active")).toBe(true);
  let ready = false;
  void binding.ready.then(() => {
    ready = true;
  });
  for (const [key, resolve] of pending)
    if (key.endsWith("normal"))
      resolve({ kind: key } as unknown as HTMLCanvasElement);
  await Promise.resolve();
  expect(ready).toBe(false);
  for (const [key, resolve] of pending)
    if (key.endsWith("happy"))
      resolve({ kind: key } as unknown as HTMLCanvasElement);
  await binding.ready;
  expect(orbit.face.child).toEqual({ kind: "80:happy" });
  expect(selected.face.child).toEqual({ kind: "112:happy" });
  await vi.advanceTimersByTimeAsync(1400);
  expect(orbit.face.child).toEqual({ kind: "80:normal" });
  expect(selected.face.child).toEqual({ kind: "112:normal" });
  expect(label.classes.has("is-tap-active")).toBe(false);
  binding();
  expect(vi.getTimerCount()).toBe(0);
  orbit.dispatchEvent(new Event("click"));
  expect(orbit.face.child).toEqual({ kind: "80:normal" });
});
