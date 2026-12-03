import type { Card } from "./SotaGame";

const INKS = ["#a65d25", "#bb4147", "#9e4179", "#6750a1"];
const CLOTH = ["#d99838", "#b94746", "#c05f92", "#7455b1"];
/** Small bounded cache of original, canvas-native playing-card illustrations. */
export class SotaArtwork {
  private readonly fronts = new Map<string, HTMLCanvasElement>();
  readonly back: HTMLCanvasElement;
  constructor(private readonly faces: HTMLCanvasElement[]) {
    this.back = this.makeBack();
  }
  private canvas(): HTMLCanvasElement {
    const c = document.createElement("canvas");
    c.width = 384;
    c.height = 576;
    return c;
  }
  private base(c: CanvasRenderingContext2D): void {
    c.fillStyle = "#fff7e2";
    c.strokeStyle = "#c9ac76";
    c.lineWidth = 3;
    c.beginPath();
    c.roundRect(2, 2, 380, 572, 20);
    c.fill();
    c.stroke();
    c.strokeStyle = "#dbca9d";
    c.lineWidth = 1.5;
    c.beginPath();
    c.roundRect(12, 12, 360, 552, 13);
    c.stroke();
  }
  private makeBack(): HTMLCanvasElement {
    const out = this.canvas(),
      c = out.getContext("2d")!;
    this.base(c);
    c.fillStyle = "#234d65";
    c.beginPath();
    c.roundRect(22, 22, 340, 532, 10);
    c.fill();
    c.save();
    c.beginPath();
    c.roundRect(29, 29, 326, 518, 7);
    c.clip();
    c.lineWidth = 1;
    c.strokeStyle = "#83b8bb55";
    for (let i = -560; i < 600; i += 24) {
      c.beginPath();
      c.moveTo(i, 0);
      c.lineTo(i + 576, 576);
      c.stroke();
      c.beginPath();
      c.moveTo(i, 576);
      c.lineTo(i + 576, 0);
      c.stroke();
    }
    c.restore();
    c.strokeStyle = "#ebcc87";
    c.lineWidth = 3;
    c.beginPath();
    c.roundRect(35, 35, 314, 506, 8);
    c.stroke();
    c.save();
    c.translate(192, 288);
    c.rotate(Math.PI / 4);
    c.fillStyle = "#152e47";
    c.strokeStyle = "#e7c77f";
    c.lineWidth = 3;
    c.beginPath();
    c.roundRect(-98, -98, 196, 196, 20);
    c.fill();
    c.stroke();
    c.restore();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 - Math.PI / 2;
      this.pip(c, 192 + Math.cos(a) * 86, 288 + Math.sin(a) * 86, 34, i);
    }
    c.font = "900 25px Georgia";
    c.fillStyle = "#ffe6a4";
    c.textAlign = "center";
    c.fillText("MEGA", 192, 283);
    c.fillText("RAMP", 192, 312);
    c.font = "600 13px Georgia";
    c.fillStyle = "#f0d7a1";
    c.fillText("S O T A", 192, 462);
    return out;
  }
  private pip(
    c: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    character: number,
  ): void {
    c.save();
    c.translate(x, y);
    c.fillStyle = "#f1dca3";
    c.strokeStyle = INKS[character];
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.beginPath();
    c.arc(0, 0, r - 3, 0, Math.PI * 2);
    c.clip();
    c.drawImage(
      this.faces[character],
      -r + 3,
      -r + 3,
      (r - 3) * 2,
      (r - 3) * 2,
    );
    c.restore();
  }
  front(card: Card): HTMLCanvasElement {
    const key = `${card.character}:${card.rank}`,
      cached = this.fronts.get(key);
    if (cached) {
      this.fronts.delete(key);
      this.fronts.set(key, cached);
      return cached;
    }
    const out = this.canvas(),
      c = out.getContext("2d")!;
    this.base(c);
    c.fillStyle = INKS[card.character];
    c.font = "bold 34px Georgia";
    c.textAlign = "center";
    c.fillText(String(card.rank), 40, 54);
    c.save();
    c.translate(384, 576);
    c.rotate(Math.PI);
    c.fillText(String(card.rank), 40, 54);
    c.restore();
    if (card.rank < 10) {
      const positions: Record<number, number[][]> = {
        1: [[0.5, 0.5]],
        2: [
          [0.5, 0.25],
          [0.5, 0.75],
        ],
        3: [
          [0.5, 0.2],
          [0.5, 0.5],
          [0.5, 0.8],
        ],
        4: [
          [0.28, 0.25],
          [0.72, 0.25],
          [0.28, 0.75],
          [0.72, 0.75],
        ],
        5: [
          [0.28, 0.2],
          [0.72, 0.2],
          [0.5, 0.5],
          [0.28, 0.8],
          [0.72, 0.8],
        ],
        6: [
          [0.28, 0.2],
          [0.72, 0.2],
          [0.28, 0.5],
          [0.72, 0.5],
          [0.28, 0.8],
          [0.72, 0.8],
        ],
        7: [
          [0.28, 0.17],
          [0.72, 0.17],
          [0.28, 0.5],
          [0.72, 0.5],
          [0.28, 0.83],
          [0.72, 0.83],
          [0.5, 0.34],
        ],
      };
      for (const [x, y] of positions[card.rank])
        this.pip(
          c,
          65 + x * 254,
          78 + y * 420,
          card.rank === 1 ? 77 : card.rank <= 3 ? 52 : 42,
          card.character,
        );
    } else this.figure(c, card);
    this.fronts.set(key, out);
    if (this.fronts.size > 12)
      this.fronts.delete(this.fronts.keys().next().value!);
    return out;
  }
  private figure(c: CanvasRenderingContext2D, card: Card): void {
    const ink = INKS[card.character],
      cloth = CLOTH[card.character],
      knight = card.rank === 11,
      king = card.rank === 12;
    const path = (d: string, fill: string, stroke = ink, width = 3) => {
      c.fillStyle = fill;
      c.strokeStyle = stroke;
      c.lineWidth = width;
      const p = new Path2D(d);
      c.fill(p);
      c.stroke(p);
    };
    // Fine frame and a quiet parchment backdrop give all twelve court cards one visual language.
    c.fillStyle = "#ecd9b13d";
    c.fillRect(61, 74, 262, 421);
    c.strokeStyle = "#c9ac76";
    c.strokeRect(61, 74, 262, 421);
    c.fillStyle = "#e1c68b";
    c.beginPath();
    c.ellipse(192, 463, 114, 10, 0, 0, Math.PI * 2);
    c.fill();
    if (knight) {
      // Horse in profile: lifted foreleg, saddle, reins and the rider's tall standard.
      path("M82 330 Q52 318 58 365 L43 397 Q51 409 67 386 L89 359Z", "#cdb78c");
      path(
        "M88 333 Q138 303 219 329 L247 302 L256 251 L285 241 L313 278 L309 307 L284 317 L267 356 Q217 394 140 373 L110 381Z",
        "#eee5c9",
      );
      path(
        "M104 363 L96 444 L76 457 L79 465 L111 465 L133 370 M216 369 L239 427 L275 438 L279 451 L237 451 L198 381",
        "#eee5c9",
      );
      path("M270 252 L275 222 L290 247 M259 255 L248 241 L250 282", "#d4bf96");
      path("M250 262 Q254 302 238 326 L247 334 Q275 300 267 262Z", "#9b805b");
      c.fillStyle = "#504336";
      c.beginPath();
      c.arc(288, 272, 4, 0, Math.PI * 2);
      c.fill();
      path("M286 291 L310 291 L309 307 L285 312Z", "#cdbb98");
      c.strokeStyle = ink;
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(277, 281);
      c.lineTo(308, 287);
      c.stroke();
      path("M138 323 Q176 303 208 325 L213 368 L139 368Z", cloth);
      path("M146 336 L202 336 L203 357 L146 357Z", "#e7c56e");
      c.strokeStyle = "#fff0bb";
      c.lineWidth = 2;
      c.strokeRect(151, 341, 45, 11);
      path(
        "M165 270 L143 335 L174 344 L195 293 L220 327 L242 325 L218 272Z",
        "#36495a",
      );
      path("M143 204 Q173 185 206 205 L219 279 L145 284Z", cloth);
      path("M171 207 L181 207 L190 276 L179 279Z", "#e6c068");
      c.strokeStyle = "#f7daa0";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(149, 211);
      c.lineTo(151, 272);
      c.lineTo(205, 269);
      c.stroke();
      path("M207 219 L245 246 L280 282 L273 290 L229 258 L194 240Z", "#f2d5b1");
      c.strokeStyle = "#655344";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(238, 255);
      c.lineTo(291, 300);
      c.stroke();
      path("M116 142 L124 142 L124 337 L116 337Z", "#dfb864");
      path("M124 147 L183 158 L124 184Z", cloth);
      this.pip(c, 174, 157, 48, card.character);
      path("M135 130 Q174 83 212 130 L205 136 L141 136Z", "#c4d2d2");
    } else {
      if (king) {
        path(
          "M104 215 L113 445 L274 445 L281 215 L254 215 L254 393 L133 393 L133 215Z",
          "#b88e44",
        );
        path("M119 215 L123 160 L260 160 L269 215Z", "#d4b867");
      }
      path(
        "M150 345 L140 443 L122 452 L122 464 L176 464 L186 350 M199 350 L212 443 L207 464 L259 464 L257 452 L239 440 L233 345",
        "#35475a",
      );
      path(
        king
          ? "M136 237 Q189 214 242 237 L274 419 Q192 444 110 419Z"
          : "M143 233 Q191 211 239 233 L251 356 Q195 377 132 356Z",
        cloth,
      );
      path(
        "M225 239 L237 240 L" +
          (king ? "264 413 L244 417" : "243 350 L228 357") +
          "Z",
        "#34253b28",
        cloth,
        1,
      );
      path("M180 234 L199 234 L214 351 L167 351Z", "#efce80");
      c.strokeStyle = "#ffe2a1";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(147, 243);
      c.lineTo(king ? 121 : 142, king ? 412 : 349);
      c.lineTo(king ? 263 : 242, king ? 415 : 351);
      c.stroke();
      c.fillStyle = ink;
      for (const y of [265, 290, 313]) {
        c.beginPath();
        c.arc(190, y, 3, 0, Math.PI * 2);
        c.fill();
      }
      path("M141 239 L104 286 L92 310 L108 320 L130 298 L161 267Z", cloth);
      path("M235 241 L266 279 L281 315 L268 326 L246 291 L217 270Z", cloth);
      path("M139 326 L244 326 L245 340 L137 340Z", "#d5aa4a");
      c.fillStyle = "#ffeab0";
      c.strokeStyle = ink;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(191, 333, 10, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      this.pip(c, 191, 174, 61, card.character);
      if (king) {
        path(
          "M139 135 L135 102 L158 115 L171 88 L192 112 L214 87 L226 114 L247 101 L240 138Z",
          "#e7bb55",
        );
        path("M277 214 L285 214 L285 412 L277 412Z", "#d3ac4e");
        c.fillStyle = "#e9bf59";
        c.beginPath();
        c.arc(281, 204, 14, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      } else {
        path("M135 137 Q191 94 247 137 L246 145 L135 145Z", cloth);
        path("M92 310 L100 310 L104 433 L97 458 L90 433Z", "#bcced4");
        path("M79 321 L112 321 L112 328 L79 328Z", "#dbb85f");
      }
    }
    c.fillStyle = ink;
    c.font = "bold 23px Georgia";
    c.textAlign = "center";
    c.fillText(king ? "REY" : knight ? "CABALLO" : "SOTA", 192, 531);
  }
  clear(): void {
    this.fronts.clear();
  }
}
