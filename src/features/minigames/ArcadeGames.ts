import { MINIGAME_CONFIG } from "./MinigameData";
export interface Token {
  id: number;
  character: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  duration: number;
}
export const MAX_PEN_RESIDENTS = 48;
export function bombBodyHeight(width: number, height: number): number {
  return Math.max(28, Math.min(86, height * 0.17, width * 0.1));
}
export const BOMB_BLAST_AT = 0.45;
export const BOMB_EXPLOSION_SECONDS = 0.95;
export interface BombExplosion {
  token: Token;
  age: number;
  corner: number | null;
  blasted: boolean;
}
export function bombCornerSize(width: number, height: number) {
  const body = bombBodyHeight(width, height);
  return {
    width: Math.min(width * 0.39, 390, (width - body * 0.72 - 12) / 2),
    height: Math.min(height * 0.45, 255, (height - body * 0.96 - 12) / 2),
  };
}
export function wantedField(width: number, height: number) {
  const header = Math.max(58, Math.min(90, height * 0.17));
  return {
    x: 10,
    y: header + 14,
    width: Math.max(1, width - 20),
    height: Math.max(1, height - header - 24),
    header,
  };
}
export function residentPosition(token: Token, time: number) {
  const bounce = (v: number) => {
    const n = ((v % 2) + 2) % 2;
    return n <= 1 ? n : 2 - n;
  };
  return {
    x: bounce(token.x + token.vx * time),
    y: bounce(token.y + token.vy * time),
  };
}
export class BombasGame {
  captured: Token[][] = [[], [], [], []];
  capturedCounts = [0, 0, 0, 0];
  explosions: BombExplosion[] = [];
  blastSerial = 0;
  characterScores = [0, 0, 0, 0];
  failure: { character: number; points: number; corner: number } | null = null;
  private viewport = { width: 800, height: 500 };
  private collision = this.createCollision(800, 500);
  private createCollision(w: number, h: number) {
    const size = bombCornerSize(w, h),
      body = bombBodyHeight(w, h),
      cw = size.width / w,
      ch = size.height / h;
    return {
      rx: (body * 0.36) / w,
      ry: (body * 0.48) / h,
      boxes: [
        [0, 0, cw, ch],
        [1 - cw, 0, 1, ch],
        [0, 1 - ch, cw, 1],
        [1 - cw, 1 - ch, 1, 1],
      ],
    };
  }
  setViewport(width: number, height: number): void {
    if (width === this.viewport.width && height === this.viewport.height)
      return;
    this.viewport = { width, height };
    this.collision = this.createCollision(width, height);
  }
  private moveFree(t: Token, dt: number): void {
    const { rx, ry, boxes } = this.collision;
    const steps = Math.max(1, Math.ceil(dt / 0.02)),
      step = dt / steps;
    for (let i = 0; i < steps; i++) {
      t.x += t.vx * step;
      for (const [left, top, right, bottom] of boxes)
        if (
          t.x + rx > left &&
          t.x - rx < right &&
          t.y + ry > top &&
          t.y - ry < bottom
        ) {
          if (left === 0) {
            t.x = right + rx + 0.00001;
            t.vx = Math.abs(t.vx);
          } else {
            t.x = left - rx - 0.00001;
            t.vx = -Math.abs(t.vx);
          }
        }
      t.y += t.vy * step;
      for (const [left, top, right, bottom] of boxes)
        if (
          t.x + rx > left &&
          t.x - rx < right &&
          t.y + ry > top &&
          t.y - ry < bottom
        ) {
          if (top === 0) {
            t.y = bottom + ry + 0.00001;
            t.vy = Math.abs(t.vy);
          } else {
            t.y = top - ry - 0.00001;
            t.vy = -Math.abs(t.vy);
          }
        }
      if ((t.x < 0.05 && t.vx < 0) || (t.x > 0.95 && t.vx > 0)) t.vx *= -1;
      if ((t.y < 0.06 && t.vy < 0) || (t.y > 0.94 && t.vy > 0)) t.vy *= -1;
      t.x = Math.max(0.05, Math.min(0.95, t.x));
      t.y = Math.max(0.06, Math.min(0.94, t.y));
    }
  }
  tokens: Token[] = [];
  time = 0;
  score = 0;
  lives = 3;
  combo = 0;
  nextSpawn = 0.4;
  serial = 0;
  dragging = -1;
  constructor(private random: () => number = Math.random) {}
  /** Shared, bounded progression: time and successful deliveries both advance it. */
  get pressure(): number {
    return Math.min(140, this.time * 0.65 + this.score * 0.012);
  }
  private get spawnInterval(): number {
    return Math.max(1.2, 2.4 - this.pressure * 0.0085);
  }
  private wave(): void {
    const pressure = this.pressure,
      difficulty = pressure / 140,
      doors = [this.serial % 4];
    const expected = 1 + pressure / 55;
    const budget = Math.min(
      4,
      Math.floor(expected) + (this.random() < expected % 1 ? 1 : 0),
    );
    const perDoor = [0, 0, 0, 0];
    for (let n = 0; n < budget && this.tokens.length < 22; n++) {
      let door = doors[0];
      if (n > 0) {
        const allowDouble = pressure > 90 && this.random() < 0.25;
        const candidates = [0, 1, 2, 3].filter(
          (d) => perDoor[d] < (allowDouble ? 2 : 1),
        );
        door = candidates[Math.floor(this.random() * candidates.length)];
      }
      perDoor[door]++;
      const count = perDoor[door],
        i = count - 1;
      const spread = 0.08 + difficulty * 1.05,
        offset =
          count === 2
            ? (i === 0 ? -1 : 1) * (0.35 + this.random() * 0.55) * spread
            : (this.random() - 0.5) * 2 * spread;
      const heading = [Math.PI / 2, Math.PI, -Math.PI / 2, 0][door] + offset,
        speed =
          (0.055 + difficulty * 0.105) *
          (0.7 + this.random() * (0.3 + difficulty * 0.9));
      const duration = Math.max(9, 14 - pressure * 0.025);
      this.tokens.push({
        id: this.serial++,
        character: Math.floor(this.random() * 4),
        x: door === 1 ? 0.94 : door === 3 ? 0.06 : 0.5,
        y: door === 0 ? 0.08 : door === 2 ? 0.92 : 0.5,
        vx: Math.cos(heading) * speed,
        vy: Math.sin(heading) * speed,
        life: duration,
        duration,
      });
    }
    this.nextSpawn = this.spawnInterval;
  }
  private updateExplosions(dt: number): void {
    let active = 0;
    for (const e of this.explosions) {
      e.age += dt;
      if (!e.blasted && e.age >= BOMB_BLAST_AT) {
        e.blasted = true;
        this.blastSerial++;
        if (e.corner !== null) {
          this.score = Math.max(0, this.score - this.characterScores[e.corner]);
          this.characterScores[e.corner] = 0;
          this.captured[e.corner].length = 0;
          this.capturedCounts[e.corner] = 0;
          this.lives = 0;
        } else this.lives = Math.max(0, this.lives - 1);
      }
      if (e.age < BOMB_EXPLOSION_SECONDS) this.explosions[active++] = e;
    }
    this.explosions.length = active;
  }
  get resolving(): boolean {
    return !!this.failure || this.lives <= 0;
  }
  update(dt: number): void {
    this.updateExplosions(dt);
    if (this.resolving) return;
    this.time += dt;
    this.nextSpawn -= dt;
    if (this.nextSpawn <= 0) {
      if (this.tokens.length < 22) this.wave();
      else this.nextSpawn = this.spawnInterval;
    }
    let alive = 0,
      expired = 0;
    for (const t of this.tokens) {
      t.life -= dt;
      if (t.id !== this.dragging) this.moveFree(t, dt);
      if (t.life > 0) this.tokens[alive++] = t;
      else {
        expired++;
        this.explosions.push({
          token: { ...t },
          age: 0,
          corner: null,
          blasted: false,
        });
      }
    }
    this.tokens.length = alive;
    if (expired) {
      this.combo = 0;
    }
  }
  deliver(id: number, corner: number): boolean {
    if (!Number.isInteger(corner) || corner < 0 || corner > 3) return false;
    const t = this.tokens.find((t) => t.id === id);
    if (!t || this.resolving || t.life <= 0) return false;
    this.tokens = this.tokens.filter((token) => token.id !== id);
    this.dragging = -1;
    if (t.character !== corner) {
      this.failure = {
        character: t.character,
        corner,
        points: this.characterScores[corner],
      };
      this.explosions.push({ token: { ...t }, age: 0, corner, blasted: false });
      this.combo = 0;
      return false;
    }
    this.combo++;
    const points = 20 + Math.min(20, Math.floor(this.combo / 5) * 5);
    this.score += points;
    this.nextSpawn = Math.min(this.nextSpawn, this.spawnInterval);
    this.characterScores[t.character] += points;
    this.capturedCounts[corner]++;
    // Keep the existing moving crowd permanently; further arrivals only increase totals.
    // Rendering already limits the visible crowd to 48 per pen.
    if (this.captured[corner].length < MAX_PEN_RESIDENTS)
      this.captured[corner].push({
        ...t,
        x: this.random(),
        y: this.random(),
        vx: (this.random() < 0.5 ? -1 : 1) * (0.08 + this.random() * 0.1),
        vy: (this.random() < 0.5 ? -1 : 1) * (0.08 + this.random() * 0.1),
        life: 0,
        duration: 0,
      });
    return true;
  }
}
export class BuscadosGame {
  tokens: Token[] = [];
  target = 0;
  time = 0;
  remaining = 30;
  score = 0;
  round = 0;
  mistakes = 0;
  consecutiveMistakes = 0;
  lastPenalty = 0;
  serial = 0;
  columns = 5;
  motionEnabled = true;
  radius = 24;
  roundStartedAt = 0;
  lastBonus = { seconds: 0, points: 0 };
  private viewport = { width: 800, height: 500 };
  constructor(
    private random: () => number = Math.random,
    private faceCount = 16,
    private excludedFaces: readonly (readonly number[])[] = [],
  ) {
    this.createRound();
  }
  setViewport(width: number, height: number): void {
    if (width === this.viewport.width && height === this.viewport.height)
      return;
    this.viewport = { width, height };
    this.layoutRound();
  }
  private layoutRound(): void {
    const { width, height } = this.viewport,
      f = wantedField(width, height),
      count = this.tokens.length;
    if (!count) return;
    this.columns = Math.min(
      count,
      Math.max(1, Math.ceil(Math.sqrt((count * f.width) / f.height))),
    );
    const rows = Math.ceil(count / this.columns);
    this.radius = Math.max(
      0.1,
      Math.min(34, (f.width / this.columns) * 0.47, (f.height / rows) * 0.47),
    );
    for (let i = 0; i < count; i++) {
      const t = this.tokens[i];
      t.x =
        (f.x + (((i % this.columns) + 0.5) * f.width) / this.columns) / width;
      t.y =
        (f.y + ((Math.floor(i / this.columns) + 0.5) * f.height) / rows) /
        height;
    }
  }
  private createRound(): void {
    this.roundStartedAt = this.time;
    this.target = Math.floor(this.random() * this.faceCount);
    const { width, height } = this.viewport,
      f = wantedField(width, height);
    const maxCols = Math.max(2, Math.floor(f.width / 38)),
      maxRows = Math.max(2, Math.floor(f.height / 38)),
      count = Math.min(300, 12 + this.round * 6, maxCols * maxRows);
    this.columns = Math.max(
      Math.ceil(count / maxRows),
      Math.min(maxCols, Math.ceil(Math.sqrt((count * f.width) / f.height))),
    );
    const rows = Math.ceil(count / this.columns);
    this.radius = Math.max(
      10,
      Math.min(34, (f.width / this.columns) * 0.47, (f.height / rows) * 0.47),
    );
    const chosen = Math.floor(this.random() * count),
      speed = Math.min(0.25, 0.035 + Math.max(0, this.round - 5) * 0.009);
    const excluded = this.excludedFaces[this.target] ?? [],
      candidates = Array.from({ length: this.faceCount }, (_, i) => i).filter(
        (i) => i !== this.target && !excluded.includes(i),
      );
    this.tokens = [];
    for (let i = 0; i < count; i++) {
      const target = i === chosen,
        character = target
          ? this.target
          : candidates[Math.floor(this.random() * candidates.length)];
      const moving =
          this.round >= 15 ||
          (this.round >= 5 && this.random() < (this.round < 10 ? 0.35 : 0.7)),
        angle =
          this.round < 10
            ? this.random() < 0.5
              ? 0
              : Math.PI
            : this.random() * Math.PI * 2;
      this.tokens.push({
        id: this.serial++,
        character,
        x:
          (f.x + (((i % this.columns) + 0.5) * f.width) / this.columns) / width,
        y:
          (f.y + ((Math.floor(i / this.columns) + 0.5) * f.height) / rows) /
          height,
        vx: moving ? Math.cos(angle) * speed * (0.6 + this.random() * 0.8) : 0,
        vy:
          moving && this.round >= 10
            ? Math.sin(angle) * speed * (0.6 + this.random() * 0.8)
            : 0,
        life: 0,
        duration: 0,
      });
    }
  }
  update(dt: number): void {
    if (this.remaining <= 0) return;
    this.time += dt;
    this.remaining = Math.max(0, this.remaining - dt);
    if (this.round < 5 || !this.motionEnabled) return;
    const { width: w, height: h } = this.viewport,
      f = wantedField(w, h),
      r = this.radius;
    const target = this.tokens.find((t) => t.character === this.target)!;
    // Move the target first. A small exclusion disc keeps its face completely readable.
    // Visit the target first without allocating a filtered array every frame.
    for (let i = -1; i < this.tokens.length; i++) {
      const t = i === -1 ? target : this.tokens[i];
      if (i !== -1 && t === target) continue;
      const margin = t === target ? r * 2.2 : r;
      const minX = (f.x + margin) / w,
        maxX = (f.x + f.width - margin) / w,
        minY = (f.y + margin) / h,
        maxY = (f.y + f.height - margin) / h;
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      if ((t.x < minX && t.vx < 0) || (t.x > maxX && t.vx > 0)) t.vx *= -1;
      if ((t.y < minY && t.vy < 0) || (t.y > maxY && t.vy > 0)) t.vy *= -1;
      t.x = Math.max(Math.min(minX, maxX), Math.min(Math.max(minX, maxX), t.x));
      t.y = Math.max(Math.min(minY, maxY), Math.min(Math.max(minY, maxY), t.y));
      if (t !== target) {
        let dx = (t.x - target.x) * w,
          dy = (t.y - target.y) * h,
          dist = Math.hypot(dx, dy),
          gap = r * 2 + 3;
        if (dist < gap) {
          if (dist < 0.01) {
            dx = 1;
            dy = 0;
            dist = 1;
          }
          const angle = Math.atan2(dy, dx);
          for (let attempt = 0; attempt < 24; attempt++) {
            const a = angle + (attempt * Math.PI) / 12,
              nx = target.x + (Math.cos(a) * gap) / w,
              ny = target.y + (Math.sin(a) * gap) / h;
            if (nx >= minX && nx <= maxX && ny >= minY && ny <= maxY) {
              t.x = nx;
              t.y = ny;
              dx = Math.cos(a);
              dy = Math.sin(a);
              dist = 1;
              break;
            }
          }
          t.vx = (dx / dist) * Math.max(0.025, Math.abs(t.vx));
          t.vy = (dy / dist) * Math.max(0.025, Math.abs(t.vy));
        }
      }
    }
  }
  hit(id: number): boolean {
    if (this.remaining <= 0) return false;
    const t = this.tokens.find((t) => t.id === id);
    if (!t) return false;
    if (t.character !== this.target) {
      this.lastPenalty = Math.min(
        60,
        Math.round(4 * 1.5 ** Math.min(8, this.consecutiveMistakes)),
      );
      this.consecutiveMistakes++;
      this.remaining = Math.max(0, this.remaining - this.lastPenalty);
      this.mistakes++;
      return false;
    }
    const rules = MINIGAME_CONFIG.buscados;
    const seconds = Math.max(
      rules.minimumBonusSeconds,
      rules.maximumBonusSeconds - Math.floor(this.time - this.roundStartedAt),
    );
    const points = Math.round(
      rules.minimumPoints +
        ((rules.maximumPoints - rules.minimumPoints) *
          (seconds - rules.minimumBonusSeconds)) /
          (rules.maximumBonusSeconds - rules.minimumBonusSeconds),
    );
    this.lastBonus = { seconds, points };
    this.consecutiveMistakes = 0;
    this.score += points;
    this.remaining = Math.min(60, this.remaining + seconds);
    this.round++;
    this.createRound();
    return true;
  }
}
