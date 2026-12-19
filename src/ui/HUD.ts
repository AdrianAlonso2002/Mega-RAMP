import {bombFuse} from "./BombFuse";
import {HudIconMotion} from "./HudIconMotion";
<<<<<<< Updated upstream
=======
import { makeTeleportLayers } from "./TeleportLayers";
>>>>>>> Stashed changes
import { SpriteTextures } from "../rendering/SpriteTextures";

export interface GoalBeamOrigin {
  left: { x: number; y: number };
  right: { x: number; y: number };
  center: { x: number; y: number };
}

export interface HUDCallbacks {
  onPause: () => void;
  onRestart?: () => void;
}

export class HUD {
  private readonly root: HTMLElement;
  private readonly livesEl: HTMLElement;
  private readonly itemsEl: HTMLElement;
  private readonly timeEl: HTMLElement;
  private readonly stageEl: HTMLElement;
  private readonly itemIconEl: HTMLElement;
  private readonly iconMotion:HudIconMotion;
  private readonly bannerEl: HTMLElement;
  private readonly teleportEl: HTMLElement;
  private warp?: { low: boolean; normal: HTMLElement[]; rapid: HTMLElement[] };
  private cancelWarmup?: () => void;
  private bannerAnimation?: Animation;
  private readonly confettiCanvas: HTMLCanvasElement;
  private confettiCtx: CanvasRenderingContext2D | null = null;
  private confettiAnimId: number | null = null;
  private readonly fpsBadge: HTMLElement;
  private readonly metrics:HTMLElement;
  private readonly speedBadge:HTMLElement;
  private readonly speedValue:HTMLElement;
  private lastSpeed=-1;
  private readonly cannonPanel:HTMLElement;
  private cannonFire=false;
  private readonly underwaterOverlay: HTMLElement;
  private readonly pitchBlackOverlay: HTMLElement;
  private readonly bombTime:HTMLElement;
  private readonly fuse:SVGPathElement;
  private readonly timeoutCard:HTMLElement;
  private bombLimit=60;
  private lastBombTick=-1;
  private lastBombElapsed=-1;

  private bannerTimeout = 0;
  private teleportTimeout: number | null = null;
  private teleportDeadline: number | null = null;
  private teleportRemaining = 0;
  private teleportSuspended = false;

  constructor(container: HTMLElement, callbacks: HUDCallbacks) {
    this.metrics=document.createElement("div");
    this.metrics.className="hud-metrics";
    container.appendChild(this.metrics);
    this.fpsBadge = document.createElement("div");
    this.fpsBadge.className = "hud-fps-badge";
    this.fpsBadge.style.display = "none";
    this.fpsBadge.innerHTML = `<span data-fps-val>60</span><span style="font-size: 0.72em; opacity: 0.8; margin-left: 2px;">FPS</span>`;
    this.metrics.appendChild(this.fpsBadge);
    this.speedBadge=document.createElement("div");
    this.speedBadge.className="hud-speed-badge";
    this.speedBadge.style.display="none";
    this.speedBadge.setAttribute("aria-label","Velocidad en kilómetros por hora");
    this.speedBadge.innerHTML=`<span data-speed-val>0</span><span class="hud-metric-unit">km/h</span>`;
    this.speedValue=this.speedBadge.querySelector("[data-speed-val]")!;
    this.metrics.appendChild(this.speedBadge);

    this.root = document.createElement("div");
    this.root.className = "game-hud";

    this.root.innerHTML = `
      <canvas class="hud-confetti-canvas"></canvas>
      <div class="hud-underwater-overlay" data-underwater style="opacity: 0; pointer-events: none;"></div>
      <div class="hud-pitch-black-overlay" data-pitch-black style="opacity: 0; pointer-events: none;"></div>

      <div class="hud-teleport-overlay" data-teleport style="display: none;">
        <div class="teleport-hyperspace"></div>
        <div class="teleport-vortex"></div>
        <div class="teleport-shockwave"></div>
        <div class="teleport-shockwave shockwave-delay"></div>
        <div class="teleport-flash"></div>
      </div>

      <div class="hud-top-bar">
        <div class="hud-badge hud-lives">
          <span class="hud-icon">❤️</span>
          <span class="hud-val" data-lives>5</span>
        </div>

        <div class="hud-badge hud-items">
          <span class="hud-icon" data-item-icon>🥖</span>
          <span class="hud-val" data-collectibles>0/10</span>
        </div>

        <div class="hud-badge hud-stage">
          <span data-stage-badge>M1-N1-E1</span>
        </div>

        <div class="hud-badge hud-bomb" role="timer" aria-label="Tiempo restante">
          <svg viewBox="0 0 220 56" preserveAspectRatio="none" class="hud-fuse" aria-hidden="true"><path class="hud-fuse-ash" d="M194 6 H18 Q6 6 6 18 V38 Q6 50 18 50 H202 Q214 50 214 38 V18 Q214 6 202 6 H194"/><path data-fuse pathLength="1000" d="M194 6 H18 Q6 6 6 18 V38 Q6 50 18 50 H202 Q214 50 214 38 V18 Q214 6 202 6 H194"/></svg>
          <span class="hud-bomb-icon" aria-hidden="true">💣</span><span class="hud-val" data-bomb-time>01:00</span>
        </div>

        <div class="hud-actions">
          <button class="btn-hud" id="hud-btn-pause" title="Pausar">⏸️</button>
        </div>
      </div>

      <div class="hud-badge hud-time hud-elapsed" aria-label="Tiempo total de la etapa"><span aria-hidden="true">⏱️</span><span class="hud-val" data-time>00:00.00</span></div>
      <div class="hud-timeout" data-timeout hidden role="alert"><div>💣<strong>¡SE ACABÓ EL TIEMPO!</strong></div></div>

      <div class="hud-banner" data-banner style="display: none;"></div>
      <div class="hud-cannon-panel" data-cannon-panel hidden><span>Apunta con WASD, flechas o joystick · <b data-cannon-angle></b></span><button class="btn-hud" data-cannon-fire>Disparar · Espacio</button></div>
    `;

    container.appendChild(this.root);

    this.livesEl = this.root.querySelector("[data-lives]")!;
    this.itemsEl = this.root.querySelector("[data-collectibles]")!;
    this.timeEl = this.root.querySelector("[data-time]")!;
    this.bombTime=this.root.querySelector('[data-bomb-time]')!;
    this.fuse=this.root.querySelector('[data-fuse]')!;
    this.timeoutCard=this.root.querySelector('[data-timeout]')!;
    this.stageEl = this.root.querySelector("[data-stage-badge]")!;
    this.itemIconEl = this.root.querySelector("[data-item-icon]")!;
    this.iconMotion=new HudIconMotion(this.root.querySelector('.hud-lives .hud-icon')!,this.itemIconEl,this.root.querySelector('.hud-bomb-icon')!);
    this.bannerEl = this.root.querySelector("[data-banner]")!;
    this.cannonPanel=this.root.querySelector("[data-cannon-panel]")!;
    this.root.querySelector("[data-cannon-fire]")!.addEventListener("pointerdown",event=>{event.preventDefault();event.stopPropagation();this.cannonFire=true;});
    this.teleportEl = this.root.querySelector("[data-teleport]")!;
    this.underwaterOverlay = this.root.querySelector("[data-underwater]")!;
    this.pitchBlackOverlay = this.root.querySelector("[data-pitch-black]")!;
    this.confettiCanvas = this.root.querySelector(".hud-confetti-canvas")!;
    this.confettiCtx = this.confettiCanvas.getContext("2d");

    this.root.querySelector("#hud-btn-pause")?.addEventListener("click", () => {
      callbacks.onPause();
    });
  }

  setItemIcon(emoji: string, itemId?: string): void {
    if (itemId) {
      const cvs = SpriteTextures.getCollectibleCanvas(itemId, 24);
      cvs.style.cssText = "display: inline-block; vertical-align: middle; width: 22px; height: 22px; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.4));";
      this.itemIconEl.innerHTML = "";
      this.itemIconEl.appendChild(cvs);
    } else {
      this.itemIconEl.textContent = emoji;
    }
  }

  private currentStageMax = 10;

  setIconMotionEnabled(enabled:boolean):void {this.iconMotion.setEnabled(enabled);}
  setBombLimit(seconds:number):void {this.bombLimit=seconds;this.lastBombTick=-1;this.lastBombElapsed=-1;this.iconMotion.resetBomb();this.hideTimeout();}
  showTimeout():void {this.timeoutCard.hidden=false;}
  hideTimeout():void {this.timeoutCard.hidden=true;}

  setStageInfo(world: number, level: number, stage: number, maxCollectibles = 10, stageName?: string): void {
    this.setMechanicHint(null);
    const stageCode = `M${world}-N${level}-E${stage}`;
    if (stageName) {
      this.stageEl.innerHTML = `<span class="hud-stage-code">${stageCode}</span><span class="hud-stage-sep">:</span><span class="hud-stage-name">${stageName}</span>`;
    } else {
      this.stageEl.innerHTML = `<span class="hud-stage-code">${stageCode}</span>`;
    }
    this.currentStageMax = maxCollectibles;
    this.iconMotion.resetItems();
    this.itemsEl.textContent = `0/${maxCollectibles}`;
  }

  clearBanner(): void {
    clearTimeout(this.bannerTimeout);
    this.bannerEl.style.display = "none";
  }

  private mechanicEl:HTMLElement|null=null;
  setMechanicHint(text:string|null):void {
    if(!text){if(this.mechanicEl)this.mechanicEl.hidden=true;return;}
    if(!this.mechanicEl){this.mechanicEl=document.createElement('div');this.mechanicEl.className='hud-mechanic-hint';this.mechanicEl.style.cssText='position:absolute;bottom:28px;left:50%;transform:translateX(-50%);max-width:680px;width:80%;padding:14px 20px;border:1px solid #91dfdf80;border-radius:16px;background:#21334ee8;color:#f0edf5;font-size:15px;text-align:center;pointer-events:none';this.root.appendChild(this.mechanicEl);}
    if(this.mechanicEl.textContent!==text)this.mechanicEl.textContent=text;this.mechanicEl.hidden=false;
  }

  showBanner(text: string, durationMs = 1200, color = "#ffeb3b"): void {
    clearTimeout(this.bannerTimeout);
    this.bannerEl.textContent = text;
    this.bannerEl.style.color = color;
    this.bannerEl.style.display = "block";
    this.bannerAnimation?.cancel();
    if (this.bannerEl.animate) {
      this.bannerAnimation = this.bannerEl.animate([
        { transform: 'translateX(-50%) scale(.5)', opacity: 0 },
        { transform: 'translateX(-50%) scale(1)', opacity: 1 },
      ], { duration: 300, easing: 'cubic-bezier(.175,.885,.32,1.275)' });
    } else this.bannerEl.classList.add("banner-pop");

    this.bannerTimeout = window.setTimeout(() => {
      this.bannerEl.style.display = "none";
    }, durationMs);
  }

<<<<<<< Updated upstream
  /**
   * Triggers the fullscreen cosmic teleportation warp animation when clearing the goal
   */
=======
  prepareGoalEffects(loading = false): void {
    const low = this.graphicsQuality() === 'low';
    this.sizeConfetti();
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    if (this.warp?.low !== low) {
      try {
        this.warp = { low, normal: makeTeleportLayers(low, false), rapid: makeTeleportLayers(low, true) };
      } catch {
        // The original CSS animation works even on devices without Canvas2D.
        this.warp = undefined;
        return;
      }
    }
    if (!loading) return;
    // A detached canvas still pays its first compositing cost on the goal frame.
    // Paint both palettes under the loading cover, without starting HUD timers.
    this.cancelWarmup?.();
    const preview = document.createElement('div');
    preview.className = 'hud-teleport-overlay';
    preview.setAttribute('aria-hidden', 'true');
    preview.style.opacity = '0.001';
    const { normal, rapid } = this.warp;
    preview.replaceChildren(...normal);
    document.body.append(preview);
    let frame = 0, id = 0;
    const cancel = () => {
      cancelAnimationFrame(id);
      preview.remove();
      this.cancelWarmup = undefined;
    };
    const tick = () => {
      if (++frame === 5) {
        preview.classList.add('is-rapid');
        preview.replaceChildren(...rapid);
      }
      if (frame >= 10) cancel();
      else id = requestAnimationFrame(tick);
    };
    this.cancelWarmup = cancel;
    id = requestAnimationFrame(tick);
  }

>>>>>>> Stashed changes
  triggerTeleport(durationMs = 1300,rapid=false): void {
    if (!this.teleportEl) return;
    this.cancelWarmup?.();
    this.clearTeleport();
<<<<<<< Updated upstream
=======
    if (this.warp) this.teleportEl.replaceChildren(...(rapid ? this.warp.rapid : this.warp.normal));
>>>>>>> Stashed changes
    this.teleportEl.classList.toggle('is-rapid',rapid);
    this.teleportEl.style.display = "flex";
    this.teleportDeadline = performance.now() + durationMs;
    this.teleportTimeout = window.setTimeout(() => {
      this.clearTeleport();
    }, durationMs);
  }

  /**
   * Freezes the flash at full coverage while the next stage is built and compiled.
   * The held layer is opaque, so the 3D canvas can stay frozen underneath it.
   */
  holdTeleport(): void {
    if (!this.teleportEl || this.teleportEl.style.display === "none") return;
    if (this.teleportTimeout !== null) {
      clearTimeout(this.teleportTimeout);
      this.teleportTimeout = null;
      this.teleportDeadline = null;
      this.teleportRemaining = 0;
    }
    this.teleportEl.classList.remove('is-releasing');
    this.teleportEl.classList.add('is-holding');
  }

  /**
   * Fades the held flash out over the first frames of the new stage.
   */
  releaseTeleport(durationMs = 520): void {
    if (!this.teleportEl || this.teleportEl.style.display === "none") return;
    const duration = Math.max(120, durationMs);
    if (this.teleportTimeout !== null) {
      clearTimeout(this.teleportTimeout);
      this.teleportTimeout = null;
      this.teleportDeadline = null;
      this.teleportRemaining = 0;
    }
    this.teleportEl.classList.remove('is-holding');
    this.teleportEl.classList.add('is-releasing');
    if (typeof this.teleportEl.style.setProperty === "function") {
      this.teleportEl.style.setProperty("--teleport-release", `${duration}ms`);
    }
    this.teleportDeadline = performance.now() + duration + 80;
    this.teleportTimeout = window.setTimeout(() => {
      this.clearTeleport();
    }, duration + 80);
  }

  clearTeleport(): void {
    if (this.teleportTimeout !== null) {
      clearTimeout(this.teleportTimeout);
      this.teleportTimeout = null;
    }
    this.teleportDeadline = null;
    this.teleportRemaining = 0;
    this.teleportSuspended = false;
    if (this.teleportEl) {
      this.teleportEl.style.display = "none";
      this.teleportEl.classList.remove('is-rapid');
      this.teleportEl.classList.remove('is-holding');
      this.teleportEl.classList.remove('is-releasing');
      this.teleportEl.classList.remove('is-effects-paused');
    }
  }

  private suspendTeleport(): void {
    if (!this.teleportEl) return;
    this.teleportSuspended = true;
    this.teleportEl.classList.add('is-effects-paused');
    if (this.teleportTimeout !== null) {
      this.teleportRemaining = Math.max(0, (this.teleportDeadline ?? performance.now()) - performance.now());
      clearTimeout(this.teleportTimeout);
      this.teleportTimeout = null;
      this.teleportDeadline = null;
    }
  }

  private resumeTeleport(): void {
    if (!this.teleportSuspended) return;
    this.teleportSuspended = false;
    this.teleportEl?.classList.remove('is-effects-paused');
    if (this.teleportRemaining > 0 && this.teleportEl && this.teleportEl.style.display !== 'none') {
      const remaining = this.teleportRemaining;
      this.teleportRemaining = 0;
      this.teleportDeadline = performance.now() + remaining;
      this.teleportTimeout = window.setTimeout(() => this.clearTeleport(), remaining);
    }
  }

  /**
   * Activates or deactivates the underwater / submerged fluid camera overlay tint
   */
  setUnderwater(active: boolean, fluidType: "water" | "honey" = "water"): void {
    if (!this.underwaterOverlay) return;
    if (active) {
      this.underwaterOverlay.classList.remove("fluid-water", "fluid-honey");
      this.underwaterOverlay.classList.add(`fluid-${fluidType}`);
      this.underwaterOverlay.classList.add("active");
    } else {
      this.underwaterOverlay.classList.remove("active");
    }
  }

  /**
   * Activates or deactivates the nocturnal pitch-black route vignette overlay (M3-N4-E9)
   */
  setPitchBlack(active: boolean): void {
    if (!this.pitchBlackOverlay) return;
    if (active) {
      this.pitchBlackOverlay.classList.add("active");
    } else {
      this.pitchBlackOverlay.classList.remove("active");
    }
  }

  private graphicsQuality(): "low" | "medium" | "high" {
    const value = document.documentElement.dataset.quality;
    return value === "low" || value === "high" ? value : "medium";
  }

<<<<<<< Updated upstream
=======
  private sizeConfetti(): number {
    const quality = this.graphicsQuality();
    const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
    const limit = quality === 'low' ? 900 : quality === 'high' ? 1400 : 1150;
    const scale = Math.min(1, limit / Math.max(w, h));
    const width = Math.max(1, Math.round(w * scale)), height = Math.max(1, Math.round(h * scale));
    if (this.confettiCanvas.width !== width) this.confettiCanvas.width = width;
    if (this.confettiCanvas.height !== height) this.confettiCanvas.height = height;
    return scale;
  }

>>>>>>> Stashed changes
  private stopConfetti(): void {
    if (this.confettiAnimId !== null) {
      cancelAnimationFrame(this.confettiAnimId);
      this.confettiAnimId = null;
    }
    // Cancelling the RAF is not enough: the last bitmap would otherwise return
    // as a frozen burst when the HUD becomes visible again after a pause.
    const ctx = this.confettiCtx;
    if (ctx) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, this.confettiCanvas.width, this.confettiCanvas.height);
    }
  }

  /**
   * Spawns an energetic celebratory confetti burst shooting directly from above the Goal portal.
   * The particle budget follows the selected graphics quality and the loop is capped at 60 FPS
   * (30 FPS on low). Everything is drawn in CSS pixels over a bounded backing store.
   */
  triggerConfetti(goalOrigin?: GoalBeamOrigin,challenge=false): void {
    this.stopConfetti();
    const ctx = this.confettiCtx;
    if (!ctx) return;

    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const quality = this.graphicsQuality();
<<<<<<< Updated upstream
    const maxBackingEdge = quality === "low" ? 900 : quality === "high" ? 1400 : 1150;
    const backingScale = Math.min(1, maxBackingEdge / Math.max(w, h));
    this.confettiCanvas.width = Math.max(1, Math.round(w * backingScale));
    this.confettiCanvas.height = Math.max(1, Math.round(h * backingScale));
=======
    const backingScale = this.sizeConfetti();
>>>>>>> Stashed changes

    const colors = challenge?["#ff3b24","#ff7024","#ffa52b","#ffd43b","#fff0a6"]:[
      "#ffd700", // Gold
      "#00e5ff", // Neon Cyan
      "#ff1744", // Ruby Red
      "#76ff03", // Emerald Green
      "#d500f9", // Electric Purple
      "#ff9100", // Orange
      "#ffffff", // Shimmer White
      "#ff4081"  // Hot Pink
    ];

    const reduced=document.documentElement.dataset.effects==='reduced'||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true;
    const particleCount = challenge
      ? (reduced ? 70 : quality === "high" ? 170 : quality === "low" ? 80 : 125)
      : (reduced ? 40 : quality === "high" ? 135 : quality === "low" ? 60 : 100);
    const starChance = reduced ? 0 : quality === "high" ? 0.25 : quality === "medium" ? 0.16 : 0;
    const particles = Array.from({ length: particleCount }, () => {
      let startX: number;
      let startY: number;
      let baseVx = 0;

      if (goalOrigin) {
        // Interpolate along the top lintel beam of the goal
        const t = Math.random();
        startX = goalOrigin.left.x + t * (goalOrigin.right.x - goalOrigin.left.x) + (Math.random() - 0.5) * 18;
        startY = goalOrigin.left.y + t * (goalOrigin.right.y - goalOrigin.left.y) - 6 - Math.random() * 14;
        baseVx = (t - 0.5) * 12; // Outward fountain fan spread
      } else {
        // Fallback: top center of screen
        startX = w * 0.5 + (Math.random() - 0.5) * (w * 0.45);
        startY = h * 0.22 + Math.random() * 25;
      }

      const shapeType: "rect" | "circle" | "star" =
        Math.random() < starChance ? "star" : Math.random() < 0.5 ? "circle" : "rect";

      return {
        x: startX,
        y: startY,
        vx: baseVx + (Math.random() - 0.5) * 14,
        vy: -9 - Math.random() * 11, // Strong upward fountain eruption from above the goal
        gravity: 0.33,
        size: 7 + Math.random() * 8,
        color: colors[Math.floor(Math.random() * colors.length)],
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.22,
        tilt: Math.random() * Math.PI,
        tiltSpeed: 0.06 + Math.random() * 0.08,
        shape: shapeType,
        alpha: 1.0
      };
    });

    // One animation and a bounded burst budget; no extra canvases, timers or textures.
    const rocketCount = challenge ? (reduced ? 2 : quality === "high" ? 5 : quality === "low" ? 2 : 3) : 0;
    const rockets=Array.from({length:rocketCount},(_,i)=>({
      x:goalOrigin?.center.x??w*.5,y:goalOrigin?.center.y??h*.55,
      vx:(i-(rocketCount-1)/2)*2.6,vy:-8-i*.5,age:-i*.075,
      fuse:.32+i*.025,color:colors[i%colors.length],exploded:false
    }));

    const minInterval = quality === "low" ? 1000 / 30 : 1000 / 60;
    let lastFrame = performance.now();
    const render = (now:number) => {
      // Skip compositor frames on high refresh displays; physics still advances by real dt.
      if (now - lastFrame < minInterval * 0.9) {
        this.confettiAnimId = requestAnimationFrame(render);
        return;
      }
      const dt = Math.max(0, Math.min((now - lastFrame) / 1000, 0.05));
      const step = dt * 60;
      lastFrame = now;

      ctx.setTransform(backingScale, 0, 0, backingScale, 0, 0);
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, w, h);

      let alive = false;
      for(const rocket of rockets){
        if(rocket.exploded)continue;alive=true;rocket.age+=dt;if(rocket.age<0)continue;
        const oldX=rocket.x,oldY=rocket.y;rocket.x+=rocket.vx*step;rocket.y+=rocket.vy*step;
        ctx.beginPath();ctx.strokeStyle=rocket.color;ctx.lineWidth=reduced?1.5:2;
        ctx.moveTo(oldX,oldY+10);ctx.lineTo(rocket.x,rocket.y);ctx.stroke();
        if(rocket.age>=rocket.fuse){
          rocket.exploded=true;const count=reduced?10:18;
          for(let i=0;i<count;i++){
            const angle=i/count*Math.PI*2,speed=2+Math.random()*3;
            particles.push({x:rocket.x,y:rocket.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,gravity:.08,size:3+Math.random()*3,color:rocket.color,rot:0,rotSpeed:0,tilt:0,tiltSpeed:0,shape:'circle',alpha:1});
          }
        }
      }

      for (const p of particles) {
        p.x += p.vx*step;
        p.vy += p.gravity*step;
        p.y += p.vy*step;
        p.rot += p.rotSpeed*step;
        p.tilt += p.tiltSpeed*step;
        p.alpha -= 0.013*step;

        if (p.alpha <= 0) continue;
        alive = true;

        const cosR = Math.cos(p.rot), sinR = Math.sin(p.rot);
        const cosTilt = Math.cos(p.tilt);
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        // Compose translation + rotation + backing scale without save/restore per particle.
        ctx.setTransform(
          backingScale * cosR, backingScale * sinR,
          -backingScale * sinR, backingScale * cosR,
          backingScale * p.x, backingScale * p.y
        );

        if (p.shape === "rect") {
          ctx.fillRect(-p.size / 2, (-p.size * 0.6 * Math.abs(cosTilt)) / 2, p.size, Math.max(0.01, p.size * 0.6 * Math.abs(cosTilt)));
        } else if (p.shape === "circle") {
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 0.45, Math.max(0.01, p.size * 0.45 * Math.abs(cosTilt)), 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Sparkling star, reserved for medium/high quality.
          const r = p.size * 0.6;
          ctx.beginPath();
          ctx.moveTo(0, -r * cosTilt);
          ctx.lineTo(r * 0.3, -r * 0.3 * cosTilt);
          ctx.lineTo(r, 0);
          ctx.lineTo(r * 0.3, r * 0.3 * cosTilt);
          ctx.lineTo(0, r * cosTilt);
          ctx.lineTo(-r * 0.3, r * 0.3 * cosTilt);
          ctx.lineTo(-r, 0);
          ctx.lineTo(-r * 0.3, -r * 0.3 * cosTilt);
          ctx.closePath();
          ctx.fill();
        }
      }

      if (alive) {
        this.confettiAnimId = requestAnimationFrame(render);
      } else {
        ctx.setTransform(backingScale, 0, 0, backingScale, 0, 0);
        ctx.clearRect(0, 0, w, h);
        this.confettiAnimId = null;
      }
    };

    this.confettiAnimId = requestAnimationFrame(render);
  }

  update(
    lives: number,
    collectibles: number,
    time: number,
    maxCollectibles?: number,
    bombElapsed = time
  ): void {
    if (typeof maxCollectibles === "number" && maxCollectibles > 0) {
      this.currentStageMax = maxCollectibles;
    }
    this.livesEl.textContent = String(lives);
    this.itemsEl.textContent = `${collectibles}/${this.currentStageMax}`;

    const minutes = Math.floor(time / 60);
    const seconds = time % 60;
    this.timeEl.textContent = `${String(minutes).padStart(2, "0")}:${seconds
      .toFixed(2)
      .padStart(5, "0")}`;
    const fuse=bombFuse(bombElapsed,this.bombLimit);
    this.iconMotion.update(lives,collectibles,bombElapsed,fuse.remaining);
    if(bombElapsed!==this.lastBombElapsed){
      this.lastBombElapsed=bombElapsed;
      this.fuse.style.strokeDasharray=fuse.dash;
      this.fuse.style.strokeDashoffset=fuse.offset;
      this.fuse.style.visibility=fuse.remaining===0?'hidden':'visible';
    }
    const tick=fuse.remaining===0?Infinity:Math.floor(bombElapsed*10);
    if(tick!==this.lastBombTick) {
      this.lastBombTick=tick;
      const remaining=fuse.remaining,whole=Math.ceil(remaining);
      this.bombTime.textContent=`${String(Math.floor(whole/60)).padStart(2,'0')}:${String(whole%60).padStart(2,'0')}`;
      this.bombTime.parentElement!.classList.toggle('is-urgent',remaining<=10);
    }
  }

  updateFPS(fps: number, show: boolean): void {
    if (!show) {
      this.fpsBadge.style.display = "none";
      return;
    }
    this.fpsBadge.style.display = "flex";
    const rounded = Math.max(0, Math.round(fps));
    const valEl = this.fpsBadge.querySelector("[data-fps-val]");
    if (valEl) {
      valEl.textContent = String(rounded);
    }
    if (rounded >= 55) {
      this.fpsBadge.style.color = "#00e5ff";
      this.fpsBadge.style.borderColor = "rgba(0, 229, 255, 0.4)";
    } else if (rounded >= 30) {
      this.fpsBadge.style.color = "#ffd700";
      this.fpsBadge.style.borderColor = "rgba(255, 215, 0, 0.4)";
    } else {
      this.fpsBadge.style.color = "#ff5252";
      this.fpsBadge.style.borderColor = "rgba(255, 82, 82, 0.4)";
    }
  }

  setChromeVisible(visible: boolean): void {
    this.root.classList.toggle("is-chrome-hidden", !visible);
  }

  setVisible(visible: boolean, preserveEffects = false): void {
    this.iconMotion.setVisible(visible);
    this.root.style.display = visible ? "block" : "none";
    if (visible) {
      this.root.classList.remove("is-chrome-hidden");
      this.resumeTeleport();
    } else {
      this.stopConfetti();
      if (preserveEffects) this.suspendTeleport();
      else this.clearTeleport();
      this.updateSpeed(0, false);
      this.cannonPanel.hidden = true;
      this.cannonFire = false;
    }
  }

  setSpectatorMode(active:boolean):void {
    this.root.classList.toggle('is-spectator',active);
    this.root.setAttribute('aria-label',active?'Modo espectador. Usa pausa para salir.':'HUD de juego');
  }

  updateSpeed(metersPerSecond:number,show:boolean):void {
    this.speedBadge.style.display=show ? "flex" : "none";
    if(!show) return;
    // One world unit represents one metre; include vertical motion on slopes and jumps.
    const kmh=Number.isFinite(metersPerSecond) ? Math.round(Math.max(0,metersPerSecond)*3.6) : 0;
    if(kmh!==this.lastSpeed) {
      this.speedValue.textContent=String(kmh);
      this.lastSpeed=kmh;
    }
  }
  updateCannon(visible:boolean,pitch:number):void {
    if(this.cannonPanel.hidden===visible) this.cannonPanel.hidden=!visible;
    if(visible) this.cannonPanel.querySelector("[data-cannon-angle]")!.textContent=`${Math.round(pitch*180/Math.PI)}°`;
    else this.cannonFire=false;
  }
  consumeCannonFire():boolean {const fire=this.cannonFire;this.cannonFire=false;return fire;}


  destroy(): void {
<<<<<<< Updated upstream
=======
    this.cancelWarmup?.();
    this.bannerAnimation?.cancel();
>>>>>>> Stashed changes
    this.iconMotion.setVisible(false);
    clearTimeout(this.bannerTimeout);
    this.clearTeleport();
    this.stopConfetti();
    this.metrics.remove();
    this.root.remove();
  }
}
