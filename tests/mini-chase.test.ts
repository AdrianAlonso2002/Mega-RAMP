import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CHASE_RUNNERS,
  chaseMarkup,
  chasePath,
} from "../src/features/minigames/MiniChaseArt";

describe("minigame detail chase", () => {
  it("keeps the pack order and spread without timers", () => {
    const markup = chaseMarkup();
    expect(markup).toContain('aria-hidden="true"');
    expect(markup.match(/mini-chase-runner/g)?.length).toBe(4);
    expect(markup.match(/mini-chase-svg/g)?.length).toBe(4);
    expect(CHASE_RUNNERS.map((runner) => runner.id)).toEqual([
      "misi",
      "rony",
      "adri",
      "pao",
    ]);
    const delays = [...markup.matchAll(/--chase-delay:(-?[\d.]+)s/g)].map(
      (match) => Number(match[1]),
    );
    expect(delays).toHaveLength(4);
    // Negative delays advance the runner along the loop: Misi leads the pack.
    expect(delays[0]).toBeLessThan(delays[1]);
    expect(delays[1]).toBeLessThan(delays[2]);
    expect(delays[2]).toBeLessThan(delays[3]);
    // Misi + Rony and Adri + Pao run as tight pairs, with a wider gap between them.
    const tight = (a: number, b: number) => +Math.abs(a - b).toFixed(2);
    expect(tight(delays[0], delays[1])).toBe(0.14);
    expect(tight(delays[2], delays[3])).toBe(0.14);
    expect(tight(delays[1], delays[2])).toBeGreaterThan(0.4);
    expect(markup).not.toMatch(/setInterval|setTimeout|requestAnimationFrame|<script/);
  });

  it("builds a clockwise rounded rectangle path that fits the card", () => {
    expect(chasePath(400, 300)).toBe(
      'path("M 24 0 H 376 A 24 24 0 0 1 400 24 V 276 A 24 24 0 0 1 376 300 H 24 A 24 24 0 0 1 0 276 V 24 A 24 24 0 0 1 24 0 Z")',
    );
    // Tiny cards clamp the radius instead of overshooting the box.
    expect(chasePath(40, 40)).toContain("M 20 0");
  });

  it("stays CSS-only, glued to the border tangent and hidden with reduced motion", () => {
    const compact = (value: string) => value.replace(/\s+/g, "");
    const css = compact(
      readFileSync("src/features/minigames/minigames.css", "utf8"),
    );
    expect(css).toContain(compact("offset-path: var(--chase-path)"));
    expect(css).toContain(compact("offset-rotate: auto;"));
    expect(css).not.toContain(compact("scaleX(-1)"));
    expect(css).toContain(compact("@keyframes mini-chase-run"));
    expect(css).toContain(compact("@keyframes mini-chase-stride"));
    expect(css).toContain(compact("@keyframes mini-chase-swing"));
    // The SVG limbs use .chase-limb/.chase-arm/.chase-tail: selectors must match them.
    expect(css).toContain(compact(".mini-chase .chase-limb {"));
    expect(css).toContain(compact(".mini-chase .chase-arm {"));
    expect(css).toContain(compact(".mini-chase .chase-tail {"));
    expect(css).toContain(
      compact(
        "@media (prefers-reduced-motion: reduce) { .mini-chase { display: none; }",
      ),
    );
    const hub = compact(
      readFileSync("src/features/minigames/MinigameHub.ts", "utf8"),
    );
    expect(hub).toContain(compact("chaseMarkup()"));
    expect(hub).toContain(compact("new ResizeObserver(paint)"));
    expect(hub).toContain(compact("chaseResize?.disconnect()"));
  });
});
