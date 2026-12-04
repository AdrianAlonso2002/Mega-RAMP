import { MinigameArt, type MiniFace } from "./MinigameArt";
import { SotaArtwork } from "./SotaArtwork";
import { SpriteTextures } from "../../rendering/SpriteTextures";
import { MINI_CHARACTERS, type MinigameId } from "./MinigameData";

/** Three small, cached illustrations built from the actual cards and sprite atlases. */
export class MinigameTileArt {
  private art = new MinigameArt();
  private images = new Map<MinigameId, HTMLCanvasElement>();
  private destroyed = false;
  private faces: MiniFace[] = MINI_CHARACTERS.map((id, color) => ({
    id,
    color,
    skin: "normal",
    state: "normal",
    name: id,
  }));
  async prepare(): Promise<void> {
    await Promise.all([
      this.art.prepare(this.faces, true),
      SpriteTextures.waitForUIPortraits(),
    ]);
    if (this.destroyed) return;
    const cards = new SotaArtwork(
      this.faces.map((f) => SpriteTextures.getCharacterAvatarCanvas(f.id, 160)),
    );
    for (const id of ["sota", "bombas", "buscados"] as const) {
      const out = document.createElement("canvas");
      out.width = 420;
      out.height = 270;
      const c = out.getContext("2d")!;
      c.scale(3, 3);
      if (id === "sota") {
        for (const angle of [-29, -10, 10, 29]) {
          c.save();
          c.translate(70, 77);
          c.rotate((angle * Math.PI) / 180);
          c.shadowColor = "#0008";
          c.shadowBlur = 4;
          c.shadowOffsetY = 2;
          c.drawImage(cards.back, -21, -71, 42, 63);
          c.restore();
        }
      } else if (id === "bombas") {
        c.fillStyle = "#172236";
        c.strokeStyle = "#b0c7d7";
        c.lineWidth = 2;
        c.beginPath();
        c.arc(76, 31, 24, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.fillStyle = "#fff5";
        c.beginPath();
        c.ellipse(69, 21, 7, 4, -0.5, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = "#e5af60";
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(78, 8);
        c.quadraticCurveTo(84, -3, 98, 8);
        c.stroke();
        c.strokeStyle = "#ffd36b";
        c.lineWidth = 2;
        c.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          c.moveTo(98 + Math.cos(a) * 4, 8 + Math.sin(a) * 4);
          c.lineTo(98 + Math.cos(a) * 9, 8 + Math.sin(a) * 9);
        }
        c.stroke();
        for (let i = 0; i < 4; i++) {
          c.save();
          c.translate(28 + i * 28, 57 + (i % 2) * 3);
          c.rotate((i % 2 ? 1 : -1) * 0.12);
          this.art.drawBody(c, i, 3, 0, 0, 62);
          c.restore();
        }
      } else {
        c.save();
        c.beginPath();
        c.arc(64, 39, 35, 0, Math.PI * 2);
        c.clip();
        c.fillStyle = "#96d8de";
        c.fillRect(25, 2, 78, 75);
        // Four complete rounded heads, with the foreground pair covering the rear chins.
        const heads = [
          { x: 49, y: 28, size: 42, tilt: -0.08 },
          { x: 82, y: 24, size: 42, tilt: 0.07 },
          { x: 47, y: 56, size: 44, tilt: -0.1 },
          { x: 82, y: 55, size: 44, tilt: 0.1 },
        ];
        heads.forEach((head, i) => {
          c.save();
          c.translate(head.x, head.y);
          c.rotate(head.tilt);
          c.beginPath();
          c.ellipse(0, 0, head.size * 0.5, head.size * 0.53, 0, 0, Math.PI * 2);
          c.clip();
          this.art.drawFace(
            c,
            this.faces[i],
            0,
            -head.size / 2,
            -head.size / 2,
            head.size,
          );
          c.restore();
          c.save();
          c.translate(head.x, head.y);
          c.rotate(head.tilt);
          c.strokeStyle = "#ffe4a8";
          c.lineWidth = 1.2;
          c.beginPath();
          c.ellipse(0, 0, head.size * 0.5, head.size * 0.53, 0, 0, Math.PI * 2);
          c.stroke();
          c.restore();
        });
        c.restore();
        c.strokeStyle = "#18283d";
        c.lineWidth = 13;
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(89, 65);
        c.lineTo(113, 85);
        c.stroke();
        c.strokeStyle = "#f3bb54";
        c.lineWidth = 8;
        c.beginPath();
        c.moveTo(89, 65);
        c.lineTo(113, 85);
        c.stroke();
        c.strokeStyle = "#f5cb6b";
        c.lineWidth = 6;
        c.beginPath();
        c.arc(64, 39, 36, 0, Math.PI * 2);
        c.stroke();
        c.strokeStyle = "#fff4c9";
        c.lineWidth = 2;
        c.beginPath();
        c.arc(64, 39, 32, Math.PI * 1.05, Math.PI * 1.65);
        c.stroke();
      }
      this.images.set(id, out);
    }
    cards.clear();
  }
  paint(root: HTMLElement): void {
    root
      .querySelectorAll<HTMLCanvasElement>("canvas[data-mini-art]")
      .forEach((canvas) => {
        const image = this.images.get(canvas.dataset.miniArt as MinigameId);
        if (!image || canvas.dataset.painted) return;
        canvas.width = image.width;
        canvas.height = image.height;
        canvas.getContext("2d")!.drawImage(image, 0, 0);
        canvas.dataset.painted = "true";
      });
  }
  destroy(): void {
    this.destroyed = true;
    this.art.destroy();
    for (const canvas of this.images.values()) canvas.width = canvas.height = 1;
    this.images.clear();
  }
}
