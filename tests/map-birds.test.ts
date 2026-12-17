import { describe, expect, it } from "vitest";
import { mapBirdsMarkup } from "../src/ui/MapBirds";

const worlds = Array.from({ length: 8 }, (_, index) => ({ id: index + 1, mapX: 20 + index, mapY: 30 + index }));

describe("world map bird silhouettes", () => {
  it("keeps every bird as a CSS-animated silhouette without timers", () => {
    const markup = mapBirdsMarkup(worlds);
    expect(markup).toContain("map-bird-orbit");
    expect(markup).not.toContain("<script");
    expect(markup.match(/map-bird-flap/g)?.length).toBe(markup.match(/map-distant-bird/g)?.length);
  });

  it("beats small wings fast and gives large birds a slow glide", () => {
    const markup = mapBirdsMarkup(worlds);
    expect(markup).toContain("--bird-flap:0.62s");
    expect(markup).toContain("--bird-flap-min:0.5");
    expect(markup).toContain("is-soaring");
    expect(markup).toContain("--bird-flap:4.6s");
    expect(markup).toContain("--bird-size:17px");
  });
});
