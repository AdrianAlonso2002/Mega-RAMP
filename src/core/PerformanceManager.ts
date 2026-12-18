import type { Renderer } from "../rendering/Renderer";
/** Resolution reacts to sustained frame pressure, relative to the player's chosen cap. */
export class PerformanceManager {
  private accumulator = 0;
  private frames = 0;
  private fps = 60;
  private pressure = 0;
  private headroom = 0;
  private target = 60;
  private warmup = 2;
  private justUpgradedTimer = 0;
  private upgradeCooldown = 0;
  private wasActive = false;
  private introFrames = 0;
  private introElapsed = 0;
  private introAdjusted = false;

  constructor(private readonly renderer: Renderer) {}

  private sampleIntro(delta: number): void {
    if (this.introAdjusted || delta <= 0 || delta > 0.25) return;
    // Discard the first frames after compilation and the loading cover.
    if (++this.introFrames <= 3) return;
    this.introElapsed += delta;
    if (this.introElapsed < 0.65 || this.introFrames < 9) return;
    this.introAdjusted = true;
    const fps = (this.introFrames - 3) / this.introElapsed;
    const high = this.renderer.getQuality() === "high";
    if (fps >= (high ? 24 : 30)) return;
    // Pixel cost scales with area. Leave some headroom for fixed CPU costs.
    const scale = this.renderer.getResolutionScale();
    const factor = Math.min(Math.sqrt(fps / 36), fps / 40);
    this.renderer.setResolutionScale(Math.max(high ? 0.9 : 0.55, scale * factor));
  }

  update(delta: number, limit: string = "60", active = true, intro = false): void {
    if (intro) {
      this.wasActive = false;
      this.sampleIntro(delta);
      return;
    }
    this.introFrames = 0;
    this.introElapsed = 0;
    this.introAdjusted = false;
    const target = limit === "30" ? 30 : 60;
    if (target !== this.target || !active || !this.wasActive) {
      this.target = target;
      this.accumulator = 0;
      this.frames = 0;
      this.pressure = 0;
      this.headroom = 0;
      this.warmup = 2;
      this.justUpgradedTimer = 0;
      this.wasActive = active;
      if (!active) return;
    }
    this.accumulator += delta;
    this.frames++;
    if (this.accumulator < 1) return;

    const elapsed = this.accumulator;
    this.fps = this.frames / elapsed;
    this.accumulator = 0;
    this.frames = 0;

    if (this.warmup > 0) {
      this.warmup = Math.max(0, this.warmup - elapsed);
      return;
    }
    if (this.upgradeCooldown > 0) {
      this.upgradeCooldown = Math.max(0, this.upgradeCooldown - elapsed);
    }
    if (this.justUpgradedTimer > 0) {
      this.justUpgradedTimer = Math.max(0, this.justUpgradedTimer - elapsed);
    }

    const high = this.renderer.getQuality?.() === "high";
    this.pressure = this.fps < (high ? 24 : target * 0.8) ? this.pressure + 1 : 0;
    this.headroom = this.fps >= (high ? 28 : target * 0.96) ? this.headroom + 1 : 0;

    if (this.pressure >= 2) {
      const current = this.renderer.getResolutionScale();
      this.renderer.setResolutionScale(high ? Math.max(0.9, current - 0.05) : current - 0.08);
      if (this.justUpgradedTimer > 0) {
        // Evita oscilar si el aumento reciente supero el limite de la GPU
        this.upgradeCooldown = 20;
      }
      this.pressure = 0;
      this.headroom = 0;
      this.justUpgradedTimer = 0;
      return;
    }

    if (this.headroom >= 3 && this.upgradeCooldown <= 0) {
      const current = this.renderer.getResolutionScale();
      if (current < 1) {
        this.renderer.setResolutionScale(current + 0.06);
        this.justUpgradedTimer = 5;
      }
      this.headroom = 0;
    }
  }
  getFPS(): number {
    return this.fps;
  }
}
