import { afterEach, describe, expect, it, vi } from "vitest";
import { MinigameSession } from "../src/features/minigames/MinigameSession";

const recordingContext = () => ({
  setTransform: vi.fn(),
  fillRect: vi.fn(),
  beginPath: vi.fn(),
  ellipse: vi.fn(),
  stroke: vi.fn(),
  roundRect: vi.fn(),
  fill: vi.fn(),
  save: vi.fn(),
  clip: vi.fn(),
  restore: vi.fn(),
  fillText: vi.fn(),
  drawImage: vi.fn(),
});

afterEach(() => vi.unstubAllGlobals());

describe("Minigame static board cache", () => {
  it.each(["sota", "bombas", "buscados"])(
    "reuses %s scenery across frames and releases its surface",
    (game) => {
      const backgroundContext = recordingContext(),
        visibleContext = recordingContext();
      const surface = {
        width: 0,
        height: 0,
        getContext: () => backgroundContext,
      };
      const createElement = vi.fn(() => surface);
      vi.stubGlobal("document", { createElement });
      const session = Object.assign(Object.create(MinigameSession.prototype), {
        background: null,
        ctx: visibleContext,
        canvas: { width: 1200, height: 750 },
        width: 800,
        height: 500,
        pixelRatio: 1.5,
        [game]: {},
        faces: [{}, {}, {}, {}],
        art: { drawFace: vi.fn() },
        paintSota: vi.fn(),
        paintBombas: vi.fn(),
        paintWanted: vi.fn(),
      }) as { paint(): void; releaseBackground(): void; background: unknown };
      for (let frame = 0; frame < 600; frame++) session.paint();
      expect(createElement).toHaveBeenCalledTimes(1);
      expect(backgroundContext.ellipse).toHaveBeenCalledTimes(8);
      expect(visibleContext.ellipse).not.toHaveBeenCalled();
      expect(visibleContext.drawImage).toHaveBeenCalledTimes(600);
      expect(surface.width).toBe(1200);
      session.releaseBackground();
      expect(surface.width).toBe(1);
      expect(surface.height).toBe(1);
      expect(session.background).toBeNull();
      session.paint();
      expect(createElement).toHaveBeenCalledTimes(2);
      expect(backgroundContext.ellipse).toHaveBeenCalledTimes(16);
    },
  );
});
