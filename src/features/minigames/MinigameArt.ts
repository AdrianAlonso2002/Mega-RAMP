import { assetUrl } from "../../core/AssetUrl";
import { loadUIImage } from "../../ui/UIAssets";
import {
  getCharacterSkins,
  getCharacterSkin,
} from "../../player/CharacterSkins";
import type { ProgressionManager } from "../../progression/ProgressionManager";
import { MINI_CHARACTERS } from "./MinigameData";
import bodyAnchors from '../../config/minigameBodyAnchors.json';
export const FACE_STATES = ["normal", "scary", "happy", "sleep"] as const;
export type FaceState = (typeof FACE_STATES)[number];
export interface MiniFace {
  id: string;
  skin: string;
  name: string;
  color: number;
  state: FaceState;
}
const NAMES = ["Rony", "Adri", "Misi", "Pao"];
const STATE_NAMES = {
  normal: "Normal",
  scary: "Asustado",
  happy: "Feliz",
  sleep: "Dormido",
};
export function unlockedFaces(
  progress: Pick<ProgressionManager, "isSkinUnlocked">,
): MiniFace[] {
  return MINI_CHARACTERS.flatMap((id, color) =>
    getCharacterSkins(id)
      .filter((s) => progress.isSkinUnlocked(id, s.id))
      .flatMap((s) =>
        FACE_STATES.map((state) => ({
          id,
          skin: s.id,
          color,
          state,
          name: `${NAMES[color]}${s.id === "normal" ? "" : " · " + s.name} · ${STATE_NAMES[state]}`,
        })),
      ),
  );
}
/** Exclude Adri's similar normal/special outfit, regardless of expression. */
export function wantedFaceExclusions(faces: readonly MiniFace[]): number[][] {
  return faces.map((target) =>
    faces.flatMap((face, index) =>
      target.id === "adri" &&
      (target.skin === "normal" || target.skin === "especial") &&
      face.id === target.id &&
      face.skin === (target.skin === "normal" ? "especial" : "normal")
        ? [index]
        : [],
    ),
  );
}
export function faceFrame(state: FaceState, time: number): number {
  return state === "scary"
    ? 3 + (Math.floor(time * 4) % 2)
    : state === "happy"
      ? 5
      : state === "sleep"
        ? 6
        : 0;
}
/** Atlas images stay small; loading never initializes WebGL or the character texture cache. */
export class MinigameArt {
  private readonly faces = new Map<string, HTMLImageElement>();
  private body?: HTMLImageElement;
  private readonly inkOffsets = new Map<string, { x: number; y: number }>();
  private disposed = false;
  async prepare(catalog: readonly MiniFace[], bodies: boolean): Promise<void> {
    const jobs = [
      ...new Set(catalog.map((f) => getCharacterSkin(f.id, f.skin).spriteBase)),
    ].map((base) => async () => {
      const image = await loadUIImage(
        assetUrl(`/assets/minigames/faces-${base}.webp${base === 'adri_ssj' ? '?art=ssj-curly2' : ''}`),
      );
      if (image && !this.disposed) this.faces.set(base, image);
    });
    if (bodies)
      jobs.push(async () => {
        const image = await loadUIImage(
          assetUrl("/assets/minigames/bodies.webp"),
        );
        if (image && !this.disposed) this.body = image;
      });
    let index = 0;
    await Promise.all(
      Array.from({ length: Math.min(3, jobs.length) }, async () => {
        while (index < jobs.length) await jobs[index++]();
      }),
    );
  }
  drawFace(
    ctx: CanvasRenderingContext2D,
    face: MiniFace,
    time: number,
    x: number,
    y: number,
    size: number,
    state?: FaceState,
  ): boolean {
    const image = this.faces.get(
      getCharacterSkin(face.id, face.skin).spriteBase,
    );
    if (!image) return false;
    ctx.drawImage(
      image,
      faceFrame(state ?? face.state, time) * 128,
      0,
      128,
      128,
      x,
      y,
      size,
      size,
    );
    return true;
  }
  drawBody(
    ctx: CanvasRenderingContext2D,
    character: number,
    frame: number,
    x: number,
    y: number,
    height: number,
    shadow: string | false = false,
  ): boolean {
    if (!this.body) return false;
    if(shadow){
      const anchor=bodyAnchors[character][frame],scale=height/176;
      ctx.fillStyle=shadow;
      ctx.beginPath();
      ctx.ellipse(x+(anchor.x-64)*scale,y+(anchor.y-88)*scale,anchor.radius*scale,height*.045,0,0,Math.PI*2);
      ctx.fill();
    }
    ctx.drawImage(
      this.body,
      frame * 128,
      character * 176,
      128,
      176,
      x - (height * 128) / 352,
      y - height / 2,
      (height * 128) / 176,
      height,
    );
    return true;
  }
  /**
   * Visible-pixel offset, in source pixels, between a body cell centre and the
   * character silhouette. Menus use it to centre each pose inside its frame.
   */
  bodyInkOffset(character: number, frame: number): { x: number; y: number } | null {
    if (!this.body || this.disposed) return null;
    const key = `${character}:${frame}`;
    const cached = this.inkOffsets.get(key);
    if (cached) return cached;
    const cell = document.createElement("canvas");
    cell.width = 128;
    cell.height = 176;
    const c = cell.getContext("2d", { willReadFrequently: true });
    if (!c) return null;
    c.drawImage(this.body, frame * 128, character * 176, 128, 176, 0, 0, 128, 176);
    let data: Uint8ClampedArray;
    try {
      data = c.getImageData(0, 0, 128, 176).data;
    } catch {
      return null;
    }
    let left = 128, top = 176, right = -1, bottom = -1;
    for (let y = 0; y < 176; y++) {
      for (let x = 0; x < 128; x++) {
        if (data[(y * 128 + x) * 4 + 3] > 8) {
          if (x < left) left = x;
          if (x > right) right = x;
          if (y < top) top = y;
          if (y > bottom) bottom = y;
        }
      }
    }
    if (right < left) return null;
    const offset = { x: (left + right) / 2 - 64, y: (top + bottom) / 2 - 88 };
    this.inkOffsets.set(key, offset);
    return offset;
  }
  destroy(): void {
    this.disposed = true;
    this.faces.clear();
    this.body = undefined;
    this.inkOffsets.clear();
  }
}
