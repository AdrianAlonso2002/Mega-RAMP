/** Measures accepted frames only; independent from automatic resolution decisions. */
export class FrameRateMeter {
  private start: number | undefined;
  private last: number | undefined;
  private frames = 0;
  private fps: number | null = null;
  sample(now: number): void {
    if (!Number.isFinite(now)) return;
    if (this.last === undefined || now < this.last || now - this.last > 1000) {
      this.reset(); this.start = this.last = now; return;
    }
    if (now === this.last) return;
    this.last = now; this.frames++;
    const elapsed = now - this.start!;
    if (elapsed >= 500) {
      this.fps = this.frames * 1000 / elapsed;
      this.start = now; this.frames = 0;
    }
  }
  getFPS(): number | null { return this.fps; }
  reset(): void { this.start = this.last = undefined; this.frames = 0; this.fps = null; }
}
