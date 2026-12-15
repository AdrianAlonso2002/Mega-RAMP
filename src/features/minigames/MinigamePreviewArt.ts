import { SpriteTextures } from "../../rendering/SpriteTextures";
import { MINI_CHARACTERS, type MinigameId } from "./MinigameData";
import { MinigameArt, type MiniFace } from "./MinigameArt";
import { SotaArtwork } from "./SotaArtwork";

const WIDTH = 960;
const HEIGHT = 510;
const palette: Record<MinigameId, { accent: string; secondary: string; title: string; caption: string }> = {
  sota: { accent: "#e8c36e", secondary: "#55cbd0", title: "SOTA", caption: "TOCA · PALMEA · GANA" },
  bombas: { accent: "#f58b85", secondary: "#f4c36b", title: "BOMBAS", caption: "CADA PERSONAJE A SU RINCÓN" },
  buscados: { accent: "#8be1e5", secondary: "#b99bee", title: "BUSCADOS", caption: "OBSERVA · ELIGE · GANA" },
};

/** The frame can be much wider or taller than 16:9, so every element is placed
 *  with normalized coordinates and a size that follows the available height. */
interface Stage {
  w: number;
  h: number;
  s: number;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Promotional menu illustrations, built once from the real minigame art. */
export class MinigamePreviewArt {
  private readonly art = new MinigameArt();
  private readonly faces: MiniFace[] = MINI_CHARACTERS.map((id, color) => ({
    id, color, skin: "normal", state: "normal", name: id,
  }));
  private cards?: SotaArtwork;
  private prepared = false;

  get ready(): boolean {
    return this.prepared;
  }

  async prepare(): Promise<void> {
    const [avatars] = await Promise.all([
      Promise.all(this.faces.map(async (face) =>
        (await SpriteTextures.prepareCharacterAvatar(face.id, 160)) ??
        SpriteTextures.getCharacterAvatarCanvas(face.id, 160),
      )),
      this.art.prepare(this.faces, true),
    ]);
    this.cards = new SotaArtwork(avatars);
    this.prepared = true;
  }

  render(id: MinigameId, aspectRatio = WIDTH / HEIGHT): HTMLCanvasElement {
    const canvas = document.createElement("canvas");
    const ratio = Number.isFinite(aspectRatio) && aspectRatio > 0 ? aspectRatio : WIDTH / HEIGHT;
    const idealHeight = WIDTH / ratio;
    if (idealHeight > 1300) {
      canvas.width = Math.round(1300 * ratio);
      canvas.height = 1300;
    } else if (idealHeight < 140) {
      canvas.width = Math.round(140 * ratio);
      canvas.height = 140;
    } else {
      canvas.width = WIDTH;
      canvas.height = Math.round(idealHeight);
    }
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", `Ilustración del minijuego ${palette[id].title.toLowerCase()}`);
    const ctx = canvas.getContext("2d")!;
    const colors = palette[id];
    this.background(ctx, colors.accent, colors.secondary, canvas.width, canvas.height);
    const stage: Stage = {
      w: canvas.width,
      h: canvas.height,
      s: clamp(Math.min(canvas.height, canvas.width * 0.62) / HEIGHT, 0.34, 1.6),
    };
    ctx.fillStyle = "#a8c5d4";
    ctx.font = `700 ${Math.max(9, 11 * stage.s)}px system-ui, sans-serif`;
    ctx.fillText("MEGA RAMP", 38, 40 * stage.s);
    ctx.fillStyle = colors.accent;
    ctx.font = `900 ${Math.max(18, 28 * stage.s)}px system-ui, sans-serif`;
    ctx.fillText(colors.title, 38, 74 * stage.s);
    if (id === "sota") this.sota(ctx, stage);
    else if (id === "bombas") this.bombas(ctx, stage);
    else this.buscados(ctx, stage);
    ctx.fillStyle = "#a8c5d4";
    ctx.font = `700 ${Math.max(9, 12 * stage.s)}px system-ui, sans-serif`;
    ctx.fillText(colors.caption, 38, stage.h - 18 * stage.s);
    return canvas;
  }

  destroy(): void {
    this.art.destroy();
    this.cards?.clear();
    this.cards = undefined;
    this.prepared = false;
  }

  private background(ctx: CanvasRenderingContext2D, accent: string, secondary: string, width: number, height: number): void {
    const base = ctx.createLinearGradient(0, 0, width, height);
    base.addColorStop(0, "#0a172e");
    base.addColorStop(0.55, "#152c46");
    base.addColorStop(1, "#0c1a32");
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, width, height);
    const glow = ctx.createRadialGradient(width * 0.62, height * 0.42, 10, width * 0.62, height * 0.42, Math.max(width, height) * 0.72);
    glow.addColorStop(0, `${accent}26`);
    glow.addColorStop(1, `${accent}00`);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
    const second = ctx.createRadialGradient(70, height, 0, 70, height, Math.max(width, height) * 0.66);
    second.addColorStop(0, `${secondary}18`);
    second.addColorStop(1, `${secondary}00`);
    ctx.fillStyle = second;
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.globalAlpha = 0.09;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1;
    for (let x = -height; x < width + height; x += 38) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + height, height);
      ctx.stroke();
    }
    ctx.restore();
    // The surrounding menu owns the rounded frame. Keep the artwork full-bleed
    // instead of drawing a second card inside the preview.
  }

  private sota(ctx: CanvasRenderingContext2D, stage: Stage): void {
    const back = this.cards?.back;
    const front = this.cards?.front({ character: 0, rank: 6 });
    if (!back || !front) return;
    const { w, h, s } = stage;
    const card = (image: HTMLCanvasElement, x: number, y: number, width: number, angle: number) => {
      ctx.save();
      ctx.translate(x * w, y * h);
      ctx.rotate(angle);
      ctx.shadowColor = "#0008";
      ctx.shadowBlur = 18 * s;
      ctx.shadowOffsetY = 9 * s;
      ctx.drawImage(image, -width / 2, -width * 0.75, width, width * 1.5);
      ctx.restore();
    };
    card(back, 0.24, 0.44, 134 * s, -0.22);
    card(back, 0.365, 0.43, 160 * s, 0.08);
    card(front, 0.525, 0.46, 188 * s, -0.035);
    ctx.save();
    ctx.strokeStyle = "#e8c36e99";
    ctx.lineWidth = 2 * s;
    ctx.setLineDash([4 * s, 7 * s]);
    ctx.beginPath();
    ctx.moveTo(0.115 * w, 0.655 * h);
    ctx.lineTo(0.7 * w, 0.655 * h);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#e8c36e";
    ctx.font = `900 ${Math.max(10, 16 * s)}px Georgia, serif`;
    ctx.fillText("TÚ", 0.125 * w, 0.73 * h);
    ctx.fillText("RIVAL", 0.66 * w, 0.73 * h);
    ctx.fillStyle = "#55cbd0";
    ctx.font = `800 ${Math.max(11, 18 * s)}px system-ui, sans-serif`;
    ctx.fillText("40 CARTAS", 0.787 * w, 0.353 * h);
    ctx.fillStyle = "#a8c5d4";
    ctx.font = `600 ${Math.max(9, 13 * s)}px system-ui, sans-serif`;
    ctx.fillText("UN DUELO DE REFLEJOS", 0.787 * w, 0.405 * h);
    ctx.fillStyle = "#e8c36e";
    ctx.font = `900 ${Math.max(20, 38 * s)}px Georgia, serif`;
    ctx.fillText("VS", 0.787 * w, 0.53 * h);
    const faceSize = Math.min(64 * s, (0.22 * w) / 4.8);
    const gap = faceSize * 0.14;
    const total = faceSize * 4 + gap * 3;
    const first = 0.85 * w - total / 2 + faceSize / 2;
    for (let i = 0; i < 4; i++) this.faceBubble(ctx, i, first + i * (faceSize + gap), 0.64 * h, faceSize);
    ctx.restore();
  }

  private bombas(ctx: CanvasRenderingContext2D, stage: Stage): void {
    const { w, h, s } = stage;
    const characters = [
      { index: 0, x: 0.19, y: 0.38, frame: 0 },
      { index: 1, x: 0.81, y: 0.38, frame: 3 },
      { index: 2, x: 0.19, y: 0.68, frame: 0 },
      { index: 3, x: 0.81, y: 0.68, frame: 5 },
    ];
    for (const character of characters) {
      const cx = character.x * w;
      const cy = character.y * h;
      ctx.save();
      ctx.fillStyle = "#071326aa";
      ctx.strokeStyle = "#f58b8555";
      ctx.lineWidth = 1.5 * s;
      ctx.beginPath();
      // Symmetric around the character: the old frame reserved space for the
      // removed name label, so the sprites sat low and poked out the bottom.
      ctx.roundRect(cx - 58 * s, cy - 61 * s, 116 * s, 122 * s, 16 * s);
      ctx.fill();
      ctx.stroke();
      const height = 104 * s;
      const ink = this.art.bodyInkOffset(character.index, character.frame);
      const bodyX = cx - (ink ? (ink.x * height) / 176 : 0);
      const bodyY = cy - (ink ? (ink.y * height) / 176 : 0);
      this.art.drawBody(ctx, character.index, character.frame, bodyX, bodyY, height, "#0005");
      ctx.restore();
    }
    ctx.save();
    ctx.textAlign = "center";
    const bx = 0.5 * w, by = 0.53 * h, br = 70 * s;
    ctx.fillStyle = "#0007";
    ctx.beginPath();
    ctx.ellipse(bx, by + br * 1.31, br * 1.36, br * 0.214, 0, 0, Math.PI * 2);
    ctx.fill();
    const bomb = ctx.createRadialGradient(bx - br * 0.357, by - br * 0.357, br * 0.114, bx, by + br * 0.071, br * 1.114);
    bomb.addColorStop(0, "#56657b");
    bomb.addColorStop(0.45, "#26364d");
    bomb.addColorStop(1, "#080f20");
    ctx.fillStyle = bomb;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#f58b85";
    ctx.lineWidth = 3 * s;
    ctx.stroke();
    ctx.fillStyle = "#ffffff66";
    ctx.beginPath();
    ctx.ellipse(bx - br * 0.343, by - br * 0.386, br * 0.257, br * 0.129, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#f4c36b";
    ctx.lineWidth = 6 * s;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(bx + br * 0.429, by - br * 0.9);
    ctx.quadraticCurveTo(bx + br * 0.786, by - br * 1.486, bx + br * 1.2, by - br * 1.243);
    ctx.stroke();
    ctx.fillStyle = "#f4c36b";
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(bx + br * 1.2 + Math.cos(angle) * 8 * s, by - br * 1.243 + Math.sin(angle) * 8 * s);
      ctx.lineTo(bx + br * 1.2 + Math.cos(angle) * 21 * s, by - br * 1.243 + Math.sin(angle) * 21 * s);
      ctx.stroke();
    }
    ctx.fillStyle = "#f4c36b";
    ctx.font = `900 ${Math.max(12, 20 * s)}px system-ui, sans-serif`;
    ctx.fillText("¡RÁPIDO!", bx, by + br * 1.93);
    ctx.restore();
  }

  private buscados(ctx: CanvasRenderingContext2D, stage: Stage): void {
    const { w, h, s } = stage;
    const bubbles = [
      { face: 0, x: 0.156, y: 0.341, size: 54 },
      { face: 1, x: 0.25, y: 0.569, size: 42 },
      { face: 2, x: 0.135, y: 0.716, size: 46 },
      { face: 3, x: 0.818, y: 0.333, size: 52 },
      { face: 0, x: 0.854, y: 0.573, size: 43 },
      { face: 1, x: 0.75, y: 0.729, size: 48 },
    ];
    for (const bubble of bubbles) this.faceBubble(ctx, bubble.face, bubble.x * w, bubble.y * h, bubble.size * s);
    ctx.save();
    const cx = 0.5 * w, cy = 0.51 * h, r = 126 * s;
    ctx.fillStyle = "#0006";
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 1.12, r * 0.95, r * 0.103, 0, 0, Math.PI * 2);
    ctx.fill();
    const hx = cx + r * 0.77, hy = cy + r * 0.73, ex = cx + r * 1.365, ey = cy + r * 1.28;
    ctx.strokeStyle = "#e8c36e";
    ctx.lineWidth = 13 * s;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.strokeStyle = "#8be1e5";
    ctx.lineWidth = 8 * s;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    const lens = ctx.createRadialGradient(cx - r * 0.357, cy - r * 0.516, 20 * s, cx, cy, r * 1.19);
    lens.addColorStop(0, "#4e91a955");
    lens.addColorStop(1, "#10223e88");
    ctx.fillStyle = lens;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.913, 0, Math.PI * 2);
    ctx.clip();
    this.art.drawFace(ctx, this.faces[0], 0, cx - r * 0.913, cy - r * 0.913, r * 1.825, "happy");
    ctx.restore();
    ctx.strokeStyle = "#8be1e5";
    ctx.lineWidth = 8 * s;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "#e8c36e";
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.921, Math.PI * 1.05, Math.PI * 1.65);
    ctx.stroke();
    ctx.fillStyle = "#8be1e5";
    ctx.font = `900 ${Math.max(11, 18 * s)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("¿DÓNDE ESTÁ?", cx, cy - r * 1.23);
    ctx.fillStyle = "#b99bee";
    ctx.font = `800 ${Math.max(10, 16 * s)}px system-ui, sans-serif`;
    ctx.fillText("+30 s  ·  +300 puntos", cx, cy + r * 1.51);
    ctx.restore();
  }

  private faceBubble(ctx: CanvasRenderingContext2D, face: number, x: number, y: number, size: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "#10243dcc";
    ctx.strokeStyle = "#a6dce588";
    ctx.lineWidth = Math.max(1, size * 0.04);
    ctx.beginPath();
    ctx.arc(0, 0, size / 2 + size * 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, size / 2, 0, Math.PI * 2);
    ctx.clip();
    this.art.drawFace(ctx, this.faces[face], 0, -size / 2, -size / 2, size, "happy");
    ctx.restore();
  }
}
