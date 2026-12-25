import type { ProgressionManager } from "../../progression/ProgressionManager";
import { SpriteTextures } from "../../rendering/SpriteTextures";
import {
  MinigameArt,
  unlockedFaces,
  wantedFaceExclusions,
  faceFrame,
  type MiniFace,
  type FaceState,
} from "./MinigameArt";
import { FramePacer } from "../../core/FramePacer";
import { escapeHtml } from "../../core/EscapeHtml";
import { FrameRateMeter } from '../../core/FrameRateMeter';
import { AudioManager } from "../../audio/AudioManager";
import { BALL_NAMES, MEDAL_COLORS } from "../rewards/Medals";
import {
  MINI_CHARACTERS,
  MINIGAME_CONFIG,
  DIFFICULTY_NAMES,
  type Difficulty,
  type MinigameId,
  type MiniResult,
} from "./MinigameData";
import {
  SotaGame,
  SOTA_DEAL_SECONDS,
  SOTA_UNCERTAINTY_SECONDS,
  SOTA_COLLECT_SECONDS,
} from "./SotaGame";
import { SotaArtwork } from "./SotaArtwork";
import { sotaTable, containsCard, type TableCard } from "./SotaTable";
import {
  BombasGame,
  BuscadosGame,
  bombCornerSize,
  bombBodyHeight,
  wantedField,
  residentPosition,
  BOMB_BLAST_AT,
  BOMB_EXPLOSION_SECONDS,
  WANTED_SCARE_SECONDS,
  type Token,
} from "./ArcadeGames";

const names = ["Rony", "Adri", "Misi", "Pao"];
const normalFaces: MiniFace[] = MINI_CHARACTERS.map((id, i) => ({
  id,
  skin: "normal",
  name: names[i],
  color: i,
  state: "normal",
}));
const colors = ["#eca64c", "#ff716c", "#f580b8", "#ae8cf6"];
const formatTime = (s: number) =>
  `${Math.floor(s / 60)}:${Math.floor(s % 60)
    .toString()
    .padStart(2, "0")}`;

/** One bounded canvas loop. No physics engine, WebGL context or per-frame DOM construction. */
export class MinigameSession {
  private readonly controller = new AbortController();
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly art = new MinigameArt();
  private background: HTMLCanvasElement | null = null;
  private pixelRatio = 0;
  private readonly wantedSprites = new Map<string, HTMLCanvasElement>();
  private readonly avatars: HTMLCanvasElement[];
  private readonly bubbleSprites: HTMLCanvasElement[] = [];
  private readonly faces: typeof normalFaces;
  private sotaMessage = "";
  private readonly pacer = new FramePacer();
  private readonly frameRate = new FrameRateMeter();
  getFrameFPS(): number | null {
    return this.paused || this.finished || this.navigationSuspended || this.backgroundSuspended ? null : this.frameRate.getFPS();
  }
  private readonly resize: ResizeObserver;
  private readonly audio = AudioManager.getInstance();
  private readonly sota?: SotaGame;
  private sotaArt?: SotaArtwork;
  private backgroundSuspended = false;
  private navigationSuspended = false;
  private readonly bombas?: BombasGame;
  private readonly buscados?: BuscadosGame;
  private raf = 0;
  private last = 0;
  private width = 1;
  private height = 1;
  private paused = false;
  private finished = false;
  private destroyed = false;
  private dragged: Token | null = null;
  private dragStart: { x: number; y: number } | null = null;
  private pointer: number | null = null;
  private keyboardToken = 0;
  private announcement = "";
  private announcementUntil = 0;
  private renderedHUD = "";
  private warningSecond = -1;
  private readonly reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  constructor(
    private root: HTMLElement,
    private progress: ProgressionManager,
    private game: MinigameId,
    private difficulty: Difficulty,
    private exit: () => void,
    private retry: () => void,
    covered = false,
  ) {
    this.navigationSuspended = covered;
    this.sota = game === "sota" ? new SotaGame(difficulty) : undefined;
    this.bombas = game === "bombas" ? new BombasGame() : undefined;
    this.faces = game === "buscados" ? unlockedFaces(progress) : normalFaces;
    this.buscados =
      game === "buscados"
        ? new BuscadosGame(
            Math.random,
            this.faces.length,
            wantedFaceExclusions(this.faces),
          )
        : undefined;
    if (this.buscados) this.buscados.motionEnabled = !this.reduceMotion;
    this.avatars = (game === "sota" ? this.faces : []).map((face) =>
      SpriteTextures.getCharacterAvatarCanvas(face.id, 160, face.skin),
    );
    if (game !== "bombas") this.makeBubbleSprites();
    root.innerHTML = `<section class="mini-session ${game === "sota" ? "is-sota" : game === "buscados" ? "is-arcade is-wanted" : "is-arcade"}" aria-label="${game === "sota" ? "Sota" : game === "bombas" ? "Bombas" : "Buscados"}"><header class="mini-play-header">${game === "bombas" ? '<button class="btn btn-back" data-mini-exit-run>← Salir</button>' : '<button class="btn btn-back" data-mini-pause>Ⅱ Pausa</button>'}<h1>${game === "sota" ? `Sota · ${DIFFICULTY_NAMES[difficulty]}` : game === "bombas" ? "Bombas" : "Buscados"}</h1><div class="mini-live-stats" aria-live="off"></div></header><div class="mini-board-wrap"><canvas class="mini-board" tabindex="0" aria-label="${game === "sota" ? "Mesa de cartas. Z saca carta y Espacio da una palmada." : game === "bombas" ? "Arrastra cada burbuja a su rincón. Con teclado: Tab cambia la burbuja, teclas 1 a 4 la envían al rincón indicado." : "Encuentra el personaje indicado. Tab recorre las burbujas y Espacio selecciona."}"></canvas><div class="mini-feedback" role="status" aria-live="polite"></div></div>${game === "sota" ? '<footer class="mini-play-footer"><span class="mini-instruction">Toca tu baraja para sacar. Toca la mesa para palmear.</span></footer>' : ""}</section>`;
    this.canvas = root.querySelector("canvas")!;
    this.ctx = this.canvas.getContext("2d", { alpha: false })!;
    const options = { signal: this.controller.signal };
    root
      .querySelector("[data-mini-pause]")
      ?.addEventListener("click", () => this.pause(), options);
    root
      .querySelector("[data-mini-draw]")
      ?.addEventListener("click", () => this.drawCard(), options);
    root
      .querySelector("[data-mini-slap]")
      ?.addEventListener("click", () => this.slap(), options);
    root.querySelector("[data-mini-exit-run]")?.addEventListener(
      "click",
      () => {
        if (!this.bombas?.resolving) this.finish(false);
      },
      options,
    );
    this.canvas.addEventListener("pointerdown", this.pointerDown, options);
    this.canvas.addEventListener("pointermove", this.pointerMove, options);
    this.canvas.addEventListener("pointerup", this.pointerUp, options);
    this.canvas.addEventListener(
      "pointercancel",
      () => this.cancelDrag(),
      options,
    );
    window.addEventListener("keydown", this.keyDown, options);
    document.addEventListener(
      "visibilitychange",
      () => {
        if (this.bombas) {
          this.backgroundSuspended = document.hidden;
          this.last = 0;
          this.cancelDrag();
        } else if (document.hidden) this.pause();
      },
      options,
    );
    window.addEventListener(
      "blur",
      () => {
        if (this.bombas) {
          this.backgroundSuspended = true;
          this.last = 0;
          this.cancelDrag();
        } else this.pause();
      },
      options,
    );
    window.addEventListener(
      "focus",
      () => {
        if (this.bombas) {
          this.backgroundSuspended = document.hidden;
          this.last = 0;
        }
      },
      options,
    );
    this.resize = new ResizeObserver(() => this.resizeCanvas());
    this.resize.observe(this.canvas);
    this.resizeCanvas();
    this.raf = requestAnimationFrame(this.frame);
    if (!covered) this.canvas.focus({ preventScroll: true });
  }
  async prepareForReveal(): Promise<void> {
    if(typeof navigator!=='undefined'&&navigator.onLine===false)throw new Error('Minijuego no disponible sin conexión.');
    await Promise.all([
      SpriteTextures.waitForUIPortraits(),
      this.game === "sota"
        ? Promise.resolve()
        : this.art.prepare(this.faces, this.game === "bombas"),
    ]);
    if (this.destroyed) return;
    if (this.sota) this.sotaArt = new SotaArtwork(this.avatars.slice(0, 4));
    if (this.buscados)
      for (let i = 0; i < this.faces.length; i++) {
        this.wantedBubble(i, 0);
        this.wantedBubble(i, 0.3);
      }
    this.releaseBackground();
    this.resizeCanvas();
    this.paint();
    this.updateHUD();
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
  }
  reveal(): void {
    if (this.destroyed) return;
    this.audio.startMinigame(this.game);
    this.navigationSuspended = false;
    this.last = 0;
    this.canvas.focus({ preventScroll: true });
  }
  private resizeCanvas(): void {
    const rect = this.canvas.getBoundingClientRect();
    const width = Math.max(1, rect.width),
      height = Math.max(1, rect.height);
    const dpr = Math.min(
      window.devicePixelRatio || 1,
      this.progress.getGraphicsQuality() === "low" ? 1 : 1.5,
    );
    if (
      this.width === width &&
      this.height === height &&
      this.pixelRatio === dpr
    )
      return;
    this.cancelDrag();
    this.releaseBackground();
    this.width = width;
    this.height = height;
    this.pixelRatio = dpr;
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.buscados?.setViewport(this.width, this.height);
    this.bombas?.setViewport(this.width, this.height);
    // A result/paused board has no running frame loop to repaint a resized canvas.
    if((this.finished||this.paused)&&(!this.sota||this.sotaArt))this.paint();
  }
  private frame = (now: number): void => {
    if (this.destroyed) return;
    this.raf = requestAnimationFrame(this.frame);
    if (!this.pacer.shouldRender(now, Number(this.progress.getFPSLimit())))
      return;
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0;
    this.last = now;
    if (
      this.paused ||
      this.finished ||
      this.navigationSuspended ||
      this.backgroundSuspended ||
      (this.sota && !this.sotaArt)
    )
      return;
    const previousBlast = this.bombas?.blastSerial;
    const previousWantedBlast = this.buscados?.blastSerial;
    const previousReveal = this.sota?.reveal;
    const previousResult = previousReveal?.resolved;
    const previousCollection = this.sota?.collecting;
    this.sota?.update(dt);
    if (this.sota?.reveal && this.sota.reveal !== previousReveal) {
      this.audio.playCardSlapImpact();
    }
    if (
      this.sota?.reveal?.resolved &&
      (this.sota.reveal !== previousReveal || !previousResult)
    )
      this.audio.playCardSlapResult(this.sota.reveal.correct);
    if (this.sota?.collecting && this.sota.collecting !== previousCollection)
      this.audio.playCardGather(this.sota.collecting.recipient === 0);
    this.bombas?.update(dt);
    this.buscados?.update(dt);
    if (
      (previousBlast !== undefined &&
        this.bombas!.blastSerial !== previousBlast) ||
      (previousWantedBlast !== undefined &&
        this.buscados!.blastSerial !== previousWantedBlast)
    ) {
      this.audio.playBombExplosion();
    }
    if (this.dragged && !this.bombas?.tokens.includes(this.dragged))
      this.cancelDrag();
    const remaining = this.buscados?.remaining;
    if (
      remaining !== undefined &&
      remaining > 0 &&
      remaining <= 10 &&
      Math.ceil(remaining) !== this.warningSecond
    ) {
      this.warningSecond = Math.ceil(remaining);
      this.audio.playBombWarning(this.warningSecond);
    }
    this.paint();
    this.updateHUD();
    this.frameRate.sample(now);
    if (this.sota?.winner !== null && this.sota?.winner !== undefined)
      this.finish(this.sota.winner === 0);
    else if (
      (this.bombas &&
        this.bombas.resolving &&
        !this.bombas.explosions.length) ||
      (this.buscados &&
        this.buscados.remaining <= 0 &&
        !this.buscados.reactions.size)
    )
      this.finish(false);
  };
  private updateHUD(): void {
    const state = this.sota
      ? `Tú: ${this.sota.hands[0].length} · Rival: ${this.sota.hands[1].length} · ${formatTime(this.sota.time)}`
      : this.bombas
        ? `${this.bombas.score} puntos · ♥ ${this.bombas.lives} · ${formatTime(this.bombas.time)}`
        : `${this.buscados!.score} puntos · ${Math.ceil(this.buscados!.remaining)} s`;
    if (state !== this.renderedHUD) {
      this.root.querySelector(".mini-live-stats")!.textContent = state;
      this.renderedHUD = state;
    }
    if (this.sota) {
      if (this.sota.message !== this.sotaMessage) {
        this.sotaMessage = this.sota.message;
        this.root.querySelector(".mini-instruction")!.textContent =
          this.sotaMessage;
      }
    }
    if (performance.now() > this.announcementUntil && this.announcement) {
      this.announcement = "";
      this.root.querySelector(".mini-feedback")!.textContent = "";
    }
  }
  private flash(text: string): void {
    this.announcement = text;
    this.announcementUntil = performance.now() + 1200;
    this.root.querySelector(".mini-feedback")!.textContent = text;
  }
  private makeBubbleSprites(): void {
    for (let i = 0; i < this.faces.length; i++) {
      const sprite = document.createElement("canvas");
      sprite.width = 128;
      sprite.height = 128;
      const c = sprite.getContext("2d")!,
        gradient = c.createRadialGradient(40, 32, 5, 64, 64, 63);
      gradient.addColorStop(0, "#e1ffff");
      gradient.addColorStop(0.55, colors[this.faces[i].color] + "aa");
      gradient.addColorStop(1, "#447e9e");
      c.fillStyle = gradient;
      c.beginPath();
      c.arc(64, 64, 63, 0, Math.PI * 2);
      c.fill();
      c.save();
      c.beginPath();
      c.arc(64, 64, 57, 0, Math.PI * 2);
      c.clip();
      if (!this.buscados) c.drawImage(this.avatars[i], 8, 8, 112, 112);
      c.restore();
      c.strokeStyle = "#cefbffcc";
      c.lineWidth = 2;
      c.beginPath();
      c.arc(64, 64, 62, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = "#ffffff88";
      c.beginPath();
      c.ellipse(40, 32, 16, 7, -0.6, 0, Math.PI * 2);
      c.fill();
      this.bubbleSprites.push(sprite);
    }
  }
  private bubble(
    x: number,
    y: number,
    r: number,
    character: number,
    selected = false,
    expression?: FaceState,
  ): void {
    const c = this.ctx;
    c.drawImage(
      this.buscados
        ? this.wantedBubble(character, this.buscados.time, expression)
        : this.bubbleSprites[character],
      x - r,
      y - r,
      r * 2,
      r * 2,
    );
    if (selected) {
      c.strokeStyle = "#ffda6d";
      c.lineWidth = 3;
      c.beginPath();
      c.arc(x, y, r - 1, 0, Math.PI * 2);
      c.stroke();
    }
  }
  private text(
    text: string,
    x: number,
    y: number,
    size: number,
    color = "#e8f4fc",
  ): void {
    const c = this.ctx;
    c.font = `700 ${size}px system-ui`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = color;
    c.fillText(text, x, y);
  }
  private releaseBackground(): void {
    if (this.background) {
      this.background.width = this.background.height = 1;
      this.background = null;
    }
  }
  /** One backing surface per session, rebuilt only after resize or artwork loading. */
  private buildBackground(): void {
    const surface = document.createElement("canvas");
    surface.width = this.canvas.width;
    surface.height = this.canvas.height;
    const c = surface.getContext("2d", { alpha: false })!,
      w = this.width,
      h = this.height;
    c.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
    c.fillStyle = "#102536";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "#a5d7e709";
    c.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      c.beginPath();
      c.ellipse(
        w * 0.5,
        h * 0.5,
        w * (0.13 + i * 0.08),
        h * (0.13 + i * 0.08),
        0,
        0,
        Math.PI * 2,
      );
      c.stroke();
    }
    if (this.bombas) {
      const size = bombCornerSize(w, h),
        cw = size.width,
        ch = size.height;
      for (let i = 0; i < 4; i++) {
        const x = i % 2 ? w - cw : 0,
          y = i >= 2 ? h - ch : 0;
        c.fillStyle = colors[i] + "27";
        c.strokeStyle = colors[i];
        c.lineWidth = 2;
        c.beginPath();
        c.roundRect(x + 4, y + 4, cw - 8, ch - 8, 14);
        c.fill();
        c.stroke();
        c.save();
        c.beginPath();
        c.roundRect(x + 5, y + 5, cw - 10, ch - 10, 13);
        c.clip();
        c.globalAlpha = 0.3;
        const portrait = Math.max(cw - 10, ch - 10);
        this.art.drawFace(
          c,
          this.faces[i],
          0,
          x + (cw - portrait) / 2,
          i === 0 ? y + ch * 0.28 - portrait * 0.23 : y + (ch - portrait) / 2,
          portrait,
        );
        c.restore();
        c.font = `700 ${Math.max(10, Math.min(16, ch * 0.16))}px system-ui`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillStyle = "#e8f4fc";
        c.fillText(names[i], x + cw * 0.5, y + ch * 0.12);
      }
      for (const [x, y, a, b] of [
        [w * 0.5 - 25, -8, 50, 24],
        [w - 16, h * 0.5 - 25, 24, 50],
        [w * 0.5 - 25, h - 16, 50, 24],
        [-8, h * 0.5 - 25, 24, 50],
      ]) {
        c.fillStyle = "#080f20";
        c.strokeStyle = "#7fa9b7";
        c.lineWidth = 2;
        c.beginPath();
        c.roundRect(x, y, a, b, 6);
        c.fill();
        c.stroke();
      }
    } else if (this.buscados) {
      const f = wantedField(w, h);
      c.fillStyle = "#192e43";
      c.strokeStyle = "#94c4d17a";
      c.lineWidth = 1.5;
      c.beginPath();
      c.roundRect(10, 4, w - 20, f.header, 14);
      c.fill();
      c.stroke();
      c.fillStyle = "#0c2032";
      c.strokeStyle = "#94c4d17a";
      c.beginPath();
      c.roundRect(f.x, f.y, f.width, f.height, 14);
      c.fill();
      c.stroke();
    }
    this.background = surface;
  }
  private paint(): void {
    const c = this.ctx,
      w = this.width,
      h = this.height;
    if (!this.background) this.buildBackground();
    c.drawImage(this.background!, 0, 0, w, h);
    if (this.sota) {
      this.paintSota();
      return;
    }
    if (this.bombas) {
      this.paintBombas();
      return;
    }
    this.paintWanted();
  }
  private wantedBubble(
    index: number,
    time: number,
    expression?: FaceState,
  ): HTMLCanvasElement {
    const face = this.faces[index],
      key =
        face.id +
        ":" +
        face.skin +
        ":" +
        faceFrame(expression ?? face.state, time),
      cached = this.wantedSprites.get(key);
    if (cached) return cached;
    const out = document.createElement("canvas");
    out.width = out.height = 128;
    const c = out.getContext("2d")!;
    c.drawImage(this.bubbleSprites[index], 0, 0);
    c.save();
    c.beginPath();
    c.arc(64, 64, 57, 0, Math.PI * 2);
    c.clip();
    this.art.drawFace(c, face, time, 7, 7, 114, expression);
    c.restore();
    c.strokeStyle = "#cefbffcc";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(64, 64, 62, 0, Math.PI * 2);
    c.stroke();
    this.wantedSprites.set(key, out);
    return out;
  }
  private paintWanted(): void {
    const c = this.ctx,
      w = this.width,
      h = this.height,
      g = this.buscados!,
      f = wantedField(w, h),
      face = this.faces[g.target];
    const radius = Math.min(31, (f.header - 10) * 0.45),
      x = Math.max(radius + 24, w * 0.25),
      infoWidth = Math.max(40, w * 0.7 - x - radius - 24);
    this.bubble(x, 4 + f.header * 0.5, radius, g.target, true);
    c.textAlign = "left";
    c.textBaseline = "middle";
    c.fillStyle = "#ffe19b";
    c.font = "800 " + Math.min(18, Math.max(12, w * 0.025)) + "px system-ui";
    c.fillText(
      face.id === "rony"
        ? "Rony"
        : face.id === "adri"
          ? "Adri"
          : face.id === "misi"
            ? "Misi"
            : "Pao",
      x + radius + 14,
      f.header * 0.37,
      infoWidth,
    );
    c.fillStyle = "#bbd5e0";
    c.font = "600 " + Math.min(13, Math.max(10, w * 0.02)) + "px system-ui";
    c.fillText(
      face.name.split(" · ").slice(1).join(" · "),
      x + radius + 14,
      f.header * 0.7,
      infoWidth,
    );
    if(this.announcement){
      c.textAlign="right";
      c.fillStyle=this.announcement.startsWith('−')?'#ffaaa2':'#b8f5c5';
      c.font=`700 ${Math.max(11,Math.min(18,w*.023))}px system-ui`;
      const lines=this.announcement.split(' · ');
      lines.forEach((line,i)=>c.fillText(line,w-24,4+f.header*(lines.length===1?.5:i===0?.37:.7),w*.27));
    }
    const target = g.tokens.find((t) => t.character === g.target);
    for (let i = 0; i < g.tokens.length; i++) {
      const t = g.tokens[i];
      if (t === target && g.targetOnTop) continue;
      this.bubble(
        t.x * w,
        t.y * h,
        g.radius,
        t.character,
        this.keyboardToken === i && this.canvas.matches(":focus-visible"),
        g.reactions.has(t.id)
          ? g.reactions.get(t.id)!.correct
            ? "happy"
            : "scary"
          : undefined,
      );
    }
    if (target && g.targetOnTop) {
      this.bubble(
        target.x * w,
        target.y * h,
        g.radius,
        target.character,
        this.keyboardToken === g.tokens.indexOf(target) &&
          this.canvas.matches(":focus-visible"),
        g.solved ? "happy" : undefined,
      );
    }
    for (const reaction of g.reactions.values()) {
      if (reaction.correct || !reaction.blasted) continue;
      const p =
        (reaction.age - WANTED_SCARE_SECONDS) /
        (BOMB_EXPLOSION_SECONDS - BOMB_BLAST_AT);
      this.paintBombBurst(
        reaction.token.x * w,
        reaction.token.y * h,
        g.radius * 1.6,
        p,
      );
    }
    if (target && this.progress.isAdmin()) {
      c.save();
      c.strokeStyle = "#39ff78";
      c.lineWidth = 3;
      c.beginPath();
      c.arc(
        target.x * w,
        target.y * h,
        Math.max(1, g.radius - 1),
        0,
        Math.PI * 2,
      );
      c.stroke();
      c.restore();
    }
  }

  private paintSota(): void {
    const g = this.sota!,
      c = this.ctx,
      table = sotaTable(this.width, this.height),
      center =
        g.reveal && this.height < 250
          ? {
              ...table.center,
              y: table.center.y + 4,
              width: table.center.width * 0.88,
              height: table.center.height * 0.88,
            }
          : table.center;
    this.cardStack(table.player, g.hands[0].length, false);
    this.cardStack(table.rival, g.hands[1].length, false);
    const labelSize = Math.max(11, Math.min(18, table.player.width * 0.1));
    this.text(
      "TÚ · " + g.hands[0].length + (!g.collecting&&!g.reveal&&!g.pending&&g.turn===0?" · Tu turno":""),
      table.player.x,
      Math.min(
        this.height - labelSize,
        table.player.y + table.player.height / 2 + 32,
      ),
      labelSize,
    );
    this.text(
      "RIVAL · " + g.hands[1].length + (!g.collecting&&!g.reveal&&!g.pending&&g.turn===1?" · Su turno":""),
      table.rival.x,
      Math.min(
        this.height - labelSize,
        table.rival.y + table.rival.height / 2 + 32,
      ),
      labelSize,
    );
    const reveal = g.reveal;
    if (g.collecting) {
      const target = g.collecting.recipient === 0 ? table.player : table.rival;
      for (let i = 0; i < g.pile.length; i++) {
        const delay = i * 0.003,
          p = Math.min(
            1,
            Math.max(
              0,
              (g.time - g.collecting.at - delay) /
                (SOTA_COLLECT_SECONDS - delay),
            ),
          ),
          ease = p * p * (3 - 2 * p);
        this.drawTableCard(
          i === g.pile.length - 1
            ? this.sotaArt!.front(g.pile[i])
            : this.sotaArt!.back,
          {
            x:
              center.x +
              (target.x - center.x) * ease +
              (1 - ease) * (i % 5) * 0.8,
            y:
              center.y +
              (target.y - center.y) * ease +
              (1 - ease) * (i % 8) * 1.2,
            width: center.width + (target.width - center.width) * ease,
            height: center.height + (target.height - center.height) * ease,
          },
          (1 - ease) * Math.sin(i) * 0.025,
        );
      }
    } else if (reveal) {
      const age = g.time - reveal.at;
      this.cardStack(center, reveal.cards.length, true);
      const latest = reveal.cards.at(-1)!;
      if (!reveal.resolved) {
        this.drawTableCard(this.sotaArt!.front(latest), center);
        this.drawPalm(center, Math.min(1, age / 0.13), reveal.side);
      } else {
        const spread = Math.min(1, (age - SOTA_UNCERTAINTY_SECONDS) / 0.16);
        const previous = reveal.cards.at(-2);
        if (previous)
          this.drawTableCard(
            this.sotaArt!.front(previous),
            { ...center, x: center.x - center.width * 0.32 * spread },
            -0.04 * spread,
          );
        this.drawTableCard(
          this.sotaArt!.front(latest),
          {
            ...center,
            x: center.x + center.width * 0.32 * spread,
            y: center.y + center.height * 0.025 * spread,
          },
          0.04 * spread,
        );
      }
      const labelY = Math.max(14, center.y - center.height * 0.5 - 16);
      this.text(
        reveal.resolved
          ? reveal.correct
            ? "¡BIEN!"
            : "¡MAL!"
          : reveal.side === 0
            ? "¡Has palmeado!"
            : "¡El rival ha palmeado!",
        center.x,
        labelY,
        Math.max(14, Math.min(26, center.width * 0.12)),
        reveal.resolved ? (reveal.correct ? "#91f3ba" : "#ff9490") : "#ffe1a0",
      );
    } else {
      const travelling =
        g.pile.length > 0 && g.time - g.lastAction < SOTA_DEAL_SECONDS;
      this.cardStack(
        center,
        Math.max(0, g.pile.length - (travelling ? 1 : 0)),
        true,
      );
      const onTable = travelling ? g.pile.at(-2) : g.pile.at(-1);
      if (onTable) this.drawTableCard(this.sotaArt!.front(onTable), center);
      if (travelling) {
        const from = g.lastDrawer === 0 ? table.player : table.rival,
          t = Math.min(1, (g.time - g.lastAction) / SOTA_DEAL_SECONDS),
          ease = 1 - (1 - t) ** 3;
        const moving = {
          x: from.x + (center.x - from.x) * ease,
          y:
            from.y +
            (center.y - from.y) * ease -
            Math.sin(Math.PI * t) * center.height * 0.04 * g.dealArc,
          width: from.width + (center.width - from.width) * ease,
          height: from.height + (center.height - from.height) * ease,
        };
        c.save();
        c.translate(moving.x, moving.y);
        c.scale(Math.max(0.08, Math.abs(Math.cos(t * Math.PI))), 1);
        this.drawTableCard(
          t < 0.5 ? this.sotaArt!.back : this.sotaArt!.front(g.pile.at(-1)!),
          { ...moving, x: 0, y: 0 },
          (1 - ease) * 0.14 * (g.lastDrawer === 0 ? 1 : -1) +
            Math.sin(Math.PI * t) * g.dealTilt,
        );
        c.restore();
      }
      if (!g.pile.length)
        this.text(
          "MESA",
          center.x,
          center.y,
          Math.max(15, center.width * 0.1),
          "#8fb3bf",
        );
    }
    this.text(
      g.pile.length + " en mesa",
      center.x,
      center.y + center.height / 2 + 20,
      labelSize,
      "#e4ce96",
    );
    if (g.pile.length && !reveal && !g.collecting)
      this.drawDealArrow(
        g.lastDrawer === 0 ? table.player : table.rival,
        center,
        g.lastDrawer === 0 ? "TÚ" : "RIVAL",
      );
  }
  private drawTableCard(
    image: HTMLCanvasElement,
    box: TableCard,
    rotation = 0,
  ): void {
    const c = this.ctx;
    c.save();
    c.translate(box.x, box.y);
    c.rotate(rotation);
    c.drawImage(image, -box.width / 2, -box.height / 2, box.width, box.height);
    c.restore();
  }
  private cardStack(box: TableCard, count: number, faceUp: boolean): void {
    const c = this.ctx,
      layers = Math.min(8, Math.ceil(count / 4));
    for (let i = layers; i > 0; i--) {
      c.fillStyle = i % 2 ? "#dfd5ba" : "#f9f0d7";
      c.strokeStyle = "#7b817e";
      c.lineWidth = 1;
      c.beginPath();
      c.roundRect(
        box.x - box.width / 2 + i * 0.7,
        box.y - box.height / 2 + i * 1.8,
        box.width,
        box.height,
        8,
      );
      c.fill();
      c.stroke();
    }
    if (count && !faceUp) this.drawTableCard(this.sotaArt!.back, box);
    if (!count) {
      c.strokeStyle = "#83acbc44";
      c.lineWidth = 1;
      c.setLineDash([6, 7]);
      c.beginPath();
      c.roundRect(
        box.x - box.width / 2,
        box.y - box.height / 2,
        box.width,
        box.height,
        10,
      );
      c.stroke();
      c.setLineDash([]);
    }
  }
  private drawDealArrow(from: TableCard, to: TableCard, label: string): void {
    const c = this.ctx,
      vertical = this.height > this.width * 1.1,
      sign = from.x < to.x ? 1 : -1;
    const ax = vertical ? from.x : from.x + sign * (from.width * 0.5 + 10),
      ay = vertical ? from.y - from.height * 0.5 - 6 : from.y;
    const bx = vertical
        ? to.x - sign * to.width * 0.32
        : to.x - sign * (to.width * 0.5 + 12),
      by = vertical ? to.y + to.height * 0.5 + 12 : to.y;
    c.strokeStyle = "#edc878";
    c.fillStyle = "#edc878";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(ax, ay);
    c.lineTo(bx, by);
    c.stroke();
    const angle = Math.atan2(by - ay, bx - ax);
    c.beginPath();
    c.moveTo(bx, by);
    c.lineTo(
      bx - Math.cos(angle - 0.45) * 10,
      by - Math.sin(angle - 0.45) * 10,
    );
    c.lineTo(
      bx - Math.cos(angle + 0.45) * 10,
      by - Math.sin(angle + 0.45) * 10,
    );
    c.closePath();
    c.fill();
    if (!vertical)
      this.text(
        label,
        (ax + bx) / 2,
        ay - 18,
        Math.max(9, Math.min(13, Math.abs(bx - ax) * 0.23)),
        "#e4ce96",
      );
  }
  private drawPalm(box: TableCard, arrival: number, side: number): void {
    const c = this.ctx,
      scale = Math.min(box.width * 0.006, 1.3),
      lift = (1 - arrival) * box.height * 0.7;
    c.save();
    c.translate(box.x, box.y - lift);
    c.scale(scale, scale);
    c.rotate(side === 0 ? -0.2 : 0.2);
    c.shadowColor = "#03071388";
    c.shadowBlur = 14;
    c.shadowOffsetY = 8;
    c.fillStyle = "#f0cca3";
    c.strokeStyle = "#9e6d50";
    c.lineWidth = 3;
    const path = new Path2D(
      "M-28 69 L-35 22 L-55-3 Q-64-17-52-22 Q-44-25-30-10 L-30-67 Q-30-84-17-81 L-13-29 L-12-88 Q-12-105 1-102 L7-32 L12-91 Q15-107 27-99 L27-26 L35-73 Q40-89 51-79 L45 6 Q48 48 28 70 L27 104 L-22 104Z",
    );
    c.fill(path);
    c.stroke(path);
    c.shadowBlur = 0;
    c.strokeStyle = "#b88a69";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-14, 28);
    c.quadraticCurveTo(6, 13, 28, 21);
    c.stroke();
    c.restore();
  }
  private paintBombas(): void {
    const c = this.ctx,
      w = this.width,
      h = this.height,
      g = this.bombas!,
      size = bombCornerSize(w, h),
      cw = size.width,
      ch = size.height;
    for (let corner = 0; corner < 4; corner++) {
      const explosion=g.explosions.find(e=>e.corner===corner),
        residents = explosion?.crowd?.tokens??g.captured[corner],
        left = corner % 2 ? w - cw : 0,
        top = corner >= 2 ? h - ch : 0,
        count = Math.max(explosion?.crowd?.count??g.capturedCounts[corner], residents.length),
        shown = residents.length,
        height =
          Math.min(this.bodyHeight() * 0.7, ch * 0.48, 52) *
          Math.min(1, Math.sqrt(12 / Math.max(1, count)));
      // Exact totals are independent of the permanently bounded moving crowd.
      for (let j = 0; j < shown; j++) {
        const token = residents[j],
          p = residentPosition(token, g.time),
          x=left + height * 0.5 + p.x * (cw - height),
          y=top + ch * 0.22 + height * 0.5 + p.y * (ch * 0.61 - height);
        if(explosion?.blasted){
          this.paintBombBurst(x,y,height,(explosion.age-BOMB_BLAST_AT)/(BOMB_EXPLOSION_SECONDS-BOMB_BLAST_AT));
        }else{
          this.art.drawBody(c,corner,explosion?3:1+(Math.floor(g.time*5+token.id)%2),x,y,height*(explosion?1+Math.min(1,explosion.age/BOMB_BLAST_AT):1),'#01060b88');
        }
      }
      this.text(
        g.characterScores[corner] + " pts · " + count,
        left + cw * 0.5,
        top + ch * 0.91,
        Math.max(9, Math.min(13, ch * 0.14)),
        "#ffe19b",
      );
    }
    const draw = (t: Token) => {
      const selected =
          t === this.dragged ||
          (g.tokens[this.keyboardToken] === t &&
            this.canvas.matches(":focus-visible")),
        height = this.bodyHeight(),
        frame =
          t.life <= 3
            ? 3 + (Math.floor(g.time * 5) % 2)
            : t.life < t.duration * 0.6
              ? 1 + (Math.floor(g.time * 8) % 2)
              : Math.floor(g.time * 3) % 2;
      this.art.drawBody(c, t.character, frame, t.x * w, t.y * h, height,selected ? '#ffda6d77' : '#01060b88');
    };
    for (const t of g.tokens) if (t !== this.dragged) draw(t);
    if (this.dragged) draw(this.dragged);
    for (const e of g.explosions) {
      const t = e.token,
        x = Math.max(
          this.bodyHeight() * 0.8,
          Math.min(w - this.bodyHeight() * 0.8, t.x * w),
        ),
        y = Math.max(
          this.bodyHeight() + 3,
          Math.min(h - this.bodyHeight() - 3, t.y * h),
        );
      c.save();
      if (!e.blasted) {
        const growth = Math.min(1, e.age / BOMB_BLAST_AT);
        this.art.drawBody(
          c,
          t.character,
          3,
          x,
          y,
          this.bodyHeight() * (1 + growth),
          '#01060b88',
        );
      } else {
        const p =
          (e.age - BOMB_BLAST_AT) / (BOMB_EXPLOSION_SECONDS - BOMB_BLAST_AT);
        this.paintBombBurst(x, y, this.bodyHeight(), p);
      }
      c.restore();
    }
  }
  private paintBombBurst(x: number, y: number, scale: number, p: number): void {
    const c = this.ctx;
    c.save();
    c.globalAlpha = Math.max(0, 1 - p);
    c.fillStyle = "#ffd36b";
    c.strokeStyle = "#ff713d";
    c.lineWidth = 3;
    c.beginPath();
    for (let i = 0; i < 16; i++) {
      const angle = (i * Math.PI) / 8,
        radius = scale * (0.6 + p) * (i % 2 ? 0.55 : 1);
      const px = x + Math.cos(angle) * radius,
        py = y + Math.sin(angle) * radius;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
  }
  private bodyHeight(): number {
    return bombBodyHeight(this.width, this.height);
  }
  private tokenRadius(): number {
    return this.bombas ? this.bodyHeight() * 0.5 : this.buscados!.radius;
  }
  private tokenPoint(t: Token): { x: number; y: number } {
    return { x: t.x, y: t.y };
  }
  private coords(e: PointerEvent): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) / r.width,
      y: (e.clientY - r.top) / r.height,
    };
  }
  private hitToken(x: number, y: number): Token | undefined {
    const tokens = this.bombas?.tokens ?? this.buscados?.tokens ?? [];
    const radius = this.tokenRadius() + (this.bombas ? 4 : 0);
    // Click priority follows the same layer order as drawing.
    if (this.buscados?.targetOnTop) {
      const target = this.buscados.tokens.find(
        (t) => t.character === this.buscados!.target,
      );
      if (
        target &&
        Math.hypot((x - target.x) * this.width, (y - target.y) * this.height) <=
          this.buscados.radius
      )
        return target;
    }
    return [...tokens].reverse().find((t) => {
      const p = this.tokenPoint(t);
      if (this.bombas)
        return (
          Math.abs(x - p.x) * this.width < this.bodyHeight() * 0.4 &&
          Math.abs(y - p.y) * this.height < this.bodyHeight() * 0.55
        );
      return (
        Math.hypot((x - p.x) * this.width, (y - p.y) * this.height) <= radius
      );
    });
  }
  private pointerDown = (e: PointerEvent): void => {
    if (
      this.paused ||
      this.finished ||
      this.navigationSuspended ||
      this.bombas?.resolving ||
      this.pointer !== null
    )
      return;
    e.preventDefault();
    this.canvas.focus({ preventScroll: true });
    const p = this.coords(e);
    if (this.sota) {
      const table = sotaTable(this.width, this.height);
      if (containsCard(table.center, p.x * this.width, p.y * this.height))
        this.slap();
      else if (containsCard(table.player, p.x * this.width, p.y * this.height))
        this.drawCard();
      return;
    }
    const token = this.hitToken(p.x, p.y);
    if (!token) return;
    if (this.buscados) {
      this.chooseTarget(token.id);
      return;
    }
    this.pointer = e.pointerId;
    this.canvas.setPointerCapture(e.pointerId);
    this.dragged = token;
    this.dragStart = { x: token.x, y: token.y };
    this.bombas!.dragging = token.id;
  };
  private pointerMove = (e: PointerEvent): void => {
    if (!this.dragged || e.pointerId !== this.pointer) return;
    const p = this.coords(e);
    this.dragged.x = Math.max(0.02, Math.min(0.98, p.x));
    this.dragged.y = Math.max(0.03, Math.min(0.97, p.y));
  };
  private pointerUp = (e: PointerEvent): void => {
    this.releasePointer(e);
  };
  private releasePointer(e: PointerEvent): void {
    if (!this.dragged || e.pointerId !== this.pointer) return;
    const p = this.coords(e),
      cw = bombCornerSize(this.width, this.height).width / this.width,
      ch = bombCornerSize(this.width, this.height).height / this.height;
    this.dragged.x = Math.max(0.02, Math.min(0.98, p.x));
    this.dragged.y = Math.max(0.03, Math.min(0.97, p.y));
    const corner = p.x < cw ? 0 : p.x > 1 - cw ? 1 : -1;
    const row = p.y < ch ? 0 : p.y > 1 - ch ? 2 : -1;
    if (corner >= 0 && row >= 0) {
      const ok = this.bombas!.deliver(this.dragged.id, corner + row);
      if (ok) {
        this.audio.playCollect();
      }
    }
    this.dragStart = null;
    this.cancelDrag();
  }
  private cancelDrag(): void {
    if (this.dragged && this.dragStart) {
      this.dragged.x = this.dragStart.x;
      this.dragged.y = this.dragStart.y;
    }
    if (this.pointer !== null && this.canvas.hasPointerCapture(this.pointer))
      this.canvas.releasePointerCapture(this.pointer);
    this.pointer = null;
    this.dragged = null;
    this.dragStart = null;
    if (this.bombas) this.bombas.dragging = -1;
  }
  private drawCard(): void {
    if (
      !this.paused &&
      !this.finished &&
      !this.navigationSuspended &&
      this.sota?.draw(0)
    )
      this.audio.playClick();
  }
  private slap(): void {
    if (this.paused || this.finished) return;
    if (!this.sota) return;
    const previous = this.sota.reveal;
    this.sota.slap(0);
    if (this.sota.reveal !== previous) {
      this.audio.playCardSlapImpact();
    }
  }
  private chooseTarget(id: number): void {
    if (!this.buscados!.canHit(id)) return;
    if (this.buscados!.hit(id)) {
      this.audio.playCollect();
      this.flash(
        `+${this.buscados!.lastBonus.seconds} s · +${this.buscados!.lastBonus.points} puntos`,
      );
      this.keyboardToken = 0;
    } else {
      this.audio.playClick();
      this.flash(`−${this.buscados!.lastPenalty} segundos`);
    }
  }
  private keyDown = (e: KeyboardEvent): void => {
    if (e.code === "Escape" && !e.repeat && !this.finished) {
      e.preventDefault();
      if (!this.bombas && !this.paused) this.pause();
      return;
    }
    if (
      this.paused ||
      this.finished ||
      this.navigationSuspended ||
      this.bombas?.resolving ||
      e.repeat
    )
      return;
    if (this.sota && (e.code === "KeyZ" || e.code === "Space")) {
      e.preventDefault();
      if (e.code === "Space") this.slap();
      else this.drawCard();
      return;
    }
    if (e.target !== this.canvas) return;
    const tokens = this.bombas?.tokens ?? this.buscados?.tokens ?? [];
    if (e.code === "Tab" && tokens.length) {
      e.preventDefault();
      this.keyboardToken =
        (this.keyboardToken + (e.shiftKey ? tokens.length - 1 : 1)) %
        tokens.length;
    } else if (
      e.code === "Space" &&
      this.buscados &&
      tokens[this.keyboardToken]
    ) {
      e.preventDefault();
      this.chooseTarget(tokens[this.keyboardToken].id);
    } else if (
      this.bombas &&
      /^Digit[1-4]$/.test(e.code) &&
      tokens[this.keyboardToken]
    ) {
      e.preventDefault();
      const ok = this.bombas.deliver(
        tokens[this.keyboardToken].id,
        Number(e.code.slice(-1)) - 1,
      );
      this.keyboardToken = 0;
      if (ok) this.audio.playCollect();
    }
  };
  private pause(): void {
    if (
      this.bombas ||
      this.paused ||
      this.finished ||
      this.destroyed ||
      this.navigationSuspended
    )
      return;
    this.paused = true;
    this.cancelDrag();
    this.dialog(
      "Pausa",
      "Tu partida está en pausa.",
      `<button class="btn btn-main" data-mini-resume>Continuar</button><button class="btn" data-mini-end>Terminar partida</button>`,
    );
    this.root.querySelector("[data-mini-resume]")!.addEventListener(
      "click",
      () => {
        this.root.querySelector(".mini-overlay")?.remove();
        this.root.querySelector<HTMLElement>(".mini-session")!.inert = false;
        this.paused = false;
        this.last = 0;
        this.canvas.focus({ preventScroll: true });
      },
      { signal: this.controller.signal },
    );
    this.root
      .querySelector("[data-mini-end]")!
      .addEventListener("click", () => this.finish(false), {
        signal: this.controller.signal,
      });
  }
  private dialog(title: string, body: string, buttons: string, preserveCards=false): void {
    this.root.querySelector(".mini-overlay")?.remove();
    const overlay = document.createElement("div");
    overlay.className = preserveCards?"mini-overlay is-sota-result":"mini-overlay";
    overlay.innerHTML = `<section class="mini-dialog" role="dialog" aria-modal="true" aria-labelledby="mini-dialog-title"><h2 id="mini-dialog-title">${escapeHtml(title)}</h2><div class="mini-dialog-body">${body}</div><div class="mini-dialog-buttons">${buttons}</div></section>`;
    this.root.querySelector<HTMLElement>(".mini-session")!.inert = true;
    this.root.append(overlay);
    overlay.querySelector<HTMLButtonElement>("button")?.focus();
    overlay.addEventListener(
      "keydown",
      (e) => {
        if (e.key !== "Tab") return;
        const buttons = Array.from(
          overlay.querySelectorAll<HTMLButtonElement>("button"),
        );
        const first = buttons[0],
          last = buttons.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      },
      { signal: this.controller.signal },
    );
  }
  private finish(won: boolean): void {
    if (this.finished) return;
    this.finished = true;
    this.cancelDrag();
    cancelAnimationFrame(this.raf);
    const model = this.sota ?? this.bombas ?? this.buscados!;
    const result: MiniResult = {
      game: this.game,
      difficulty: this.difficulty,
      won,
      score: this.sota
        ? this.sota.cardsPlayed
        : (this.bombas?.score ?? this.buscados!.score),
      duration: model.time,
    };
    const rewards = this.progress.recordMinigame(result);
    if (this.game === 'sota') this.audio.playResult(won ? 'win' : 'lose');
    else if (result.score >= (this.game === 'bombas'
      ? MINIGAME_CONFIG.bombasRewardScore : MINIGAME_CONFIG.buscadosRewardScore))
      this.audio.playResult('win');
    if(rewards.length)this.audio.playGoal(true);
    const body = `<p>${this.sota ? (won ? "¡Las 40 cartas son tuyas!" : "El duelo ha terminado. ¡Vuelve a intentarlo!") : this.bombas?.failure ? `${escapeHtml(names[this.bombas.failure.character])} ha ido al rincón equivocado. El rincón de ${escapeHtml(names[this.bombas.failure.corner])} explota y pierde sus ${escapeHtml(String(this.bombas.failure.points))} puntos.` : "¡Buen intento! Tus récords se han guardado."}</p><div class="mini-records"><div><span>${this.sota ? "Cartas jugadas" : "Puntos"}</span><b>${escapeHtml(String(result.score))}</b></div><div><span>Duración</span><b>${formatTime(result.duration)}</b></div></div>${rewards.map((f) => `<div class="mini-earned" role="status" aria-live="polite" data-ball-reward="${escapeHtml(f)}"><span class="mini-prize-orb" style="--mini-orb:${escapeHtml(String(MEDAL_COLORS[f]))}"></span><strong>¡Nueva bola ${escapeHtml(BALL_NAMES[f].toLowerCase())}!</strong><span>Ya disponible en Personajes</span></div>`).join("")}`;
    this.dialog(
      this.sota && won ? "¡Victoria!" : "Partida terminada",
      body,
      '<button class="btn btn-main" data-mini-retry>Reiniciar</button><button class="btn" data-mini-exit>Salir a Minijuegos</button>',
      !!this.sota,
    );
    this.root
      .querySelector("[data-mini-exit]")!
      .addEventListener("click", this.exit, { signal: this.controller.signal });
    this.root
      .querySelector("[data-mini-retry]")!
      .addEventListener("click", this.retry, {
        signal: this.controller.signal,
      });
  }
  destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    this.controller.abort();
    this.resize.disconnect();
    this.sotaArt?.clear();
    this.art.destroy();
    this.wantedSprites.clear();
    this.bubbleSprites.length = 0;
    this.releaseBackground();
    this.cancelDrag();
  }
}
