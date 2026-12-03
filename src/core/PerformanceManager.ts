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

  constructor(private readonly renderer: Renderer) {}

  update(delta: number, limit: string = "60", active = true): void {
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

    this.pressure = this.fps < target * 0.8 ? this.pressure + 1 : 0;
    this.headroom = this.fps >= target * 0.96 ? this.headroom + 1 : 0;

    if (this.pressure >= 2) {
      const current = this.renderer.getResolutionScale();
      this.renderer.setResolutionScale(current - 0.08);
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
