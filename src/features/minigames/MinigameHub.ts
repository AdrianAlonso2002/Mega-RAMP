import "./minigames.css";
import type { ProgressionManager } from "../../progression/ProgressionManager";
import { SpriteTextures } from "../../rendering/SpriteTextures";
import { menuIcon } from "../../ui/MenuIcons";
import { AudioManager } from "../../audio/AudioManager";
import {
  DIFFICULTIES,
  DIFFICULTY_NAMES,
  type Difficulty,
  type MinigameId,
} from "./MinigameData";
import { MinigameSession } from "./MinigameSession";

export const MINI_NAMES = {
  sota: "Sota",
  bombas: "Bombas",
  buscados: "Buscados",
};
const descriptions = {
  sota: "Un duelo de 40 cartas. Saca por turnos y palmea si las dos últimas cartas tienen el mismo valor. Sota obliga a sacar 1 carta; caballo, 2; rey, 3. Una figura nueva devuelve la obligación al rival. ¡Gana las 40 cartas!",
  bombas:
    "Lleva cada personaje a su rincón antes de que se asuste. Las puertas lanzan oleadas cada vez más variadas y rápidas. Encadena aciertos y aguanta con tus tres vidas.",
  buscados:
    "Busca la única burbuja del personaje indicado. Cada acierto suma puntos y 3 segundos; un error resta 4 segundos. Habrá más caras y empezarán a moverse. ¡Aguanta todo lo que puedas!",
};
export const miniTime = (seconds: number | null) =>
  seconds === null
    ? "—"
    : `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(2).padStart(5, "0")}`;

/** Native SVG tile art avoids image downloads and remains sharp on high-DPI screens. */
function tileArt(id: MinigameId): string {
  const content =
    id === "sota"
      ? '<g transform="rotate(-14 52 42)"><rect x="27" y="10" width="42" height="59" rx="7" fill="#8ac9d3" stroke="#e9ffff" stroke-width="2"/><path d="m36 24 22 27m0-27L36 51" stroke="#fff7" stroke-width="3"/></g><g transform="rotate(12 83 48)"><rect x="61" y="17" width="42" height="59" rx="7" fill="#fff1cd"/><circle cx="82" cy="44" r="13" fill="#f3bb66"/><path d="m75 45 5 5 10-12" fill="none" stroke="#71395b" stroke-width="4" stroke-linecap="round"/></g>'
      : id === "bombas"
        ? '<path d="M18 18h25v18H18zm79 0h25v18H97zM18 57h25v18H18zm79 0h25v18H97z" fill="#beabff" stroke="#f3edff" stroke-width="2"/><circle cx="70" cy="46" r="22" fill="#9fe6eb" stroke="#edffff" stroke-width="2"/><path d="M76 24q-6-14 8-14" stroke="#ffc05f" stroke-width="4" fill="none"/><path d="m87 7-2 7m-5-7 9 8" stroke="#ffdf8a" stroke-width="2"/><ellipse cx="62" cy="37" rx="7" ry="4" fill="#fff9"/>'
        : '<g fill="#99dfe4" stroke="#efffff" stroke-width="2"><circle cx="34" cy="30" r="14"/><circle cx="71" cy="28" r="14"/><circle cx="107" cy="32" r="14"/><circle cx="49" cy="66" r="14"/><circle cx="91" cy="65" r="14"/></g><circle cx="71" cy="28" r="19" fill="none" stroke="#ffd26b" stroke-width="4"/><path d="m85 43 15 15" stroke="#ffd26b" stroke-width="6" stroke-linecap="round"/>';
  const characters =
    id === "sota" ? ["rony", "adri"] : ["rony", "adri", "misi", "pao"];
  const positions =
    id === "sota"
      ? [
          [35, 39],
          [62, 47],
        ]
      : id === "bombas"
        ? [
            [22, 29],
            [79, 29],
            [22, 74],
            [79, 74],
          ]
        : [
            [24, 33],
            [51, 31],
            [77, 35],
            [35, 74],
          ];
  return `<span class="mini-tile-art"><svg viewBox="0 0 140 90" class="mini-icon-scene" aria-hidden="true">${content}</svg>${characters.map((id, i) => `<span class="mini-icon-face" data-mini-portrait="${id}" style="left:${positions[i][0]}%;top:${positions[i][1]}%"></span>`).join("")}</span>`;
}

export type MiniTransition = (
  direction: "forward" | "back",
  prepare: () => Promise<void>,
) => Promise<void>;
export class MinigameHub {
  readonly ready: Promise<void>;
  private selected: MinigameId = "sota";
  private difficulty: Difficulty = "easy";
  private session: MinigameSession | null = null;
  private destroyed = false;
  private starting = false;
  constructor(
    private root: HTMLElement,
    private progress: ProgressionManager,
    private back: () => void,
    private transition: MiniTransition = async (_direction, prepare) => {
      await prepare();
    },
  ) {
    ["rony", "adri", "misi", "pao"].forEach((id) =>
      SpriteTextures.getCharacterAvatarCanvas(id, 80),
    );
    this.render();
    this.ready = SpriteTextures.waitForUIPortraits().then(() => {
      if (!this.destroyed) this.portraits();
    });
  }
  private render(): void {
    if (this.destroyed) return;
    this.root.innerHTML = `<section class="mini-hub" aria-label="Minijuegos"><header class="mini-heading"><button class="btn btn-back" data-mini-back>← Volver</button><h1>Minijuegos</h1>${menuIcon("minigames")}</header><div class="mini-hub-layout"><nav class="mini-tiles" aria-label="Elegir minijuego">${(["sota", "bombas", "buscados"] as MinigameId[]).map((id) => `<button class="mini-tile" data-mini="${id}" aria-pressed="${id === this.selected}">${tileArt(id)}<strong>${MINI_NAMES[id]}</strong></button>`).join("")}</nav><article class="mini-detail"></article></div></section>`;
    this.root
      .querySelector("[data-mini-back]")!
      .addEventListener("click", this.back);
    this.root
      .querySelectorAll<HTMLButtonElement>("[data-mini]")
      .forEach((button) =>
        button.addEventListener("click", () => {
          this.selected = button.dataset.mini as MinigameId;
          AudioManager.getInstance().playClick();
          this.root
            .querySelectorAll<HTMLButtonElement>("[data-mini]")
            .forEach((b) =>
              b.setAttribute("aria-pressed", String(b === button)),
            );
          this.detail();
        }),
      );
    this.detail();
    this.portraits();
  }
  private detail(): void {
    const stats = this.progress.getMinigameStats(),
      id = this.selected;
    const detail = this.root.querySelector(".mini-detail")!;
    detail.innerHTML = `<div class="mini-detail-title">${tileArt(id)}<div><span class="mini-eyebrow">MEGA RAMP · ARCADE</span><h2>${MINI_NAMES[id]}</h2></div></div><p class="mini-description">${descriptions[id]}</p>${id === "sota" ? `<div class="mini-difficulties" role="group" aria-label="Dificultad">${DIFFICULTIES.map((d) => `<button data-difficulty="${d}" aria-pressed="${d === this.difficulty}" ${this.progress.isMinigameDifficultyUnlocked(d) ? "" : "disabled"}>${DIFFICULTY_NAMES[d]}${this.progress.isMinigameDifficultyUnlocked(d) ? "" : " 🔒"}</button>`).join("")}</div><div class="mini-records mini-sota-records">${DIFFICULTIES.map((d) => `<div><strong>${DIFFICULTY_NAMES[d]}</strong><span>${stats.sota[d].plays} partidas</span><b>${miniTime(stats.sota[d].bestTime)}</b></div>`).join("")}</div>` : `<div class="mini-records"><div><span>Partidas</span><b>${stats[id].plays}</b></div><div><span>Récord de puntos</span><b>${stats[id].bestScore}</b></div>${id === "bombas" ? `<div><span>Mejor duración</span><b>${miniTime(stats[id].bestDuration)}</b></div>` : ""}</div>`}<button class="btn btn-main mini-start" data-mini-start>Jugar${id === "sota" ? ` · ${DIFFICULTY_NAMES[this.difficulty]}` : ""}</button>`;
    detail
      .querySelectorAll<HTMLButtonElement>("[data-difficulty]")
      .forEach((button) =>
        button.addEventListener("click", () => {
          this.difficulty = button.dataset.difficulty as Difficulty;
          this.detail();
        }),
      );
    detail
      .querySelector("[data-mini-start]")!
      .addEventListener("click", () => void this.start());
    this.portraits();
  }
  private portraits(): void {
    this.root
      .querySelectorAll<HTMLElement>("[data-mini-portrait]")
      .forEach((el) => {
        if (!el.firstChild)
          el.append(
            SpriteTextures.getCharacterAvatarCanvas(
              el.dataset.miniPortrait!,
              80,
            ).cloneNode(true),
          );
      });
    // Canvas pixels are not copied by cloneNode.
    this.root
      .querySelectorAll<HTMLElement>("[data-mini-portrait]")
      .forEach((el) => {
        const c = el.querySelector("canvas")!;
        c.getContext("2d")!.drawImage(
          SpriteTextures.getCharacterAvatarCanvas(el.dataset.miniPortrait!, 80),
          0,
          0,
        );
      });
  }
  private async start(): Promise<void> {
    const button =
      this.root.querySelector<HTMLButtonElement>("[data-mini-start]");
    if (!button || button.disabled || this.starting) return;
    button.disabled = true;
    await this.navigate("forward", async () => {
      await this.ready;
      if (this.destroyed) return;
      if (this.progress.beginMinigame(this.selected, this.difficulty))
        await this.play();
    });
  }
  private async navigate(
    direction: "forward" | "back",
    prepare: () => Promise<void>,
  ): Promise<void> {
    if (this.starting || this.destroyed) return;
    this.starting = true;
    try {
      await this.transition(direction, prepare);
      if (!this.destroyed) this.session?.reveal();
    } finally {
      this.starting = false;
    }
  }
  private async play(): Promise<void> {
    this.session?.destroy();
    this.session = new MinigameSession(
      this.root,
      this.progress,
      this.selected,
      this.difficulty,
      () => {
        void this.navigate("back", async () => {
          this.session?.destroy();
          this.session = null;
          if (this.destroyed) return;
          AudioManager.getInstance().startMenuBGM();
          this.render();
          await this.ready;
          await new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          );
        });
      },
      () => {
        void this.navigate("forward", async () => {
          if (this.progress.beginMinigame(this.selected, this.difficulty))
            await this.play();
        });
      },
      true,
    );
    await this.session.prepareForReveal();
  }
  destroy(): void {
    this.destroyed = true;
    this.session?.destroy();
    this.session = null;
  }
}
