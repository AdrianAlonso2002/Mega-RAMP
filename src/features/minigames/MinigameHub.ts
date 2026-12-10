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
import { MinigameTileArt } from "./MinigameTileArt";
import { assetUrl } from "../../core/AssetUrl";
import {loadUIImage} from "../../ui/UIAssets";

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
    "Busca la única burbuja del personaje indicado. Los aciertos rápidos dan más puntos y hasta 30 segundos, con un máximo acumulado de 60. Los errores consecutivos restan 4, 6, 9… segundos. Habrá más caras y empezarán a moverse. ¡Aguanta todo lo que puedas!",
};
export const miniTime = (seconds: number | null) =>
  seconds === null
    ? "—"
    : `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(2).padStart(5, "0")}`;

/** Reuse the game's own character and card art, with no animation loop. */
function tileArt(id: MinigameId): string {
  return (
    '<span class="mini-tile-art"><canvas class="mini-icon-scene" data-mini-art="' +
    id +
    '" width="420" height="270" aria-hidden="true"></canvas></span>'
  );
}

export type MiniTransition = (
  direction: "forward" | "back",
  prepare: () => Promise<void>,
) => Promise<void>;
export class MinigameHub {
  getFrameFPS(): number | null { return this.session?.getFrameFPS() ?? null; }
  readonly ready: Promise<void>;
  private readonly tileArt = new MinigameTileArt();
  private readonly previews = new Map<MinigameId,HTMLImageElement>();
  private selected: MinigameId = "sota";
  private difficulty: Difficulty = "easy";
  private session: MinigameSession | null = null;
  private destroyed = false;
  private starting = false;
  private readonly musicController = new AbortController();
  private musicReady?: Promise<void>;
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
    this.ready = Promise.all([this.tileArt.prepare(),...(['sota','bombas','buscados'] as const).map(async id=>{
      const image=await loadUIImage(assetUrl('/assets/minigames/previews/'+id+'.webp'));
      if(!image||this.destroyed)return;
      image.alt='Captura de una partida de '+MINI_NAMES[id];image.width=960;image.height=510;
      this.previews.set(id,image);
    })]).then(()=>{if(!this.destroyed){this.portraits();this.attachPreview();}});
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
    detail.innerHTML = `<div class="mini-detail-title">${tileArt(id)}<div><span class="mini-eyebrow">MEGA RAMP · ARCADE</span><h2>${MINI_NAMES[id]}</h2></div></div><p class="mini-description">${descriptions[id]}</p><figure class="mini-preview"></figure>${id === "sota" ? `<div class="mini-difficulties" role="group" aria-label="Dificultad">${DIFFICULTIES.map((d) => `<button data-difficulty="${d}" aria-pressed="${d === this.difficulty}" ${this.progress.isMinigameDifficultyUnlocked(d) ? "" : "disabled"}>${DIFFICULTY_NAMES[d]}${this.progress.isMinigameDifficultyUnlocked(d) ? "" : " 🔒"}</button>`).join("")}</div><div class="mini-records mini-sota-records">${DIFFICULTIES.map((d) => `<div><strong>${DIFFICULTY_NAMES[d]}</strong><span>${stats.sota[d].plays} partidas</span><b>${miniTime(stats.sota[d].bestTime)}</b></div>`).join("")}</div>` : `<div class="mini-records"><div><span>Partidas</span><b>${stats[id].plays}</b></div><div><span>Récord de puntos</span><b>${stats[id].bestScore}</b></div>${id === "bombas" ? `<div><span>Mejor duración</span><b>${miniTime(stats[id].bestDuration)}</b></div>` : ""}</div>`}<button class="btn btn-main mini-start" data-mini-start>Jugar${id === "sota" ? ` · ${DIFFICULTY_NAMES[this.difficulty]}` : ""}</button>`;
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
    this.tileArt.paint(this.root);
    this.attachPreview();
  }
  private attachPreview():void {
    const image=this.previews.get(this.selected),figure=this.root.querySelector(".mini-preview");
    if(image&&figure&&figure.firstChild!==image)figure.replaceChildren(image);
  }
  private async start(): Promise<void> {
    const button =
      this.root.querySelector<HTMLButtonElement>("[data-mini-start]");
    if (!button || button.disabled || this.starting) return;
    button.disabled = true;
    // Prime the media element inside the trusted tap, including on iOS.
    this.musicReady=AudioManager.getInstance().prepareMinigameMusic(this.selected,this.musicController.signal);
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
          await AudioManager.getInstance().prepareMenuMusic('minigames');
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
    const music=this.musicReady??AudioManager.getInstance().prepareMinigameMusic(this.selected,this.musicController.signal);
    await Promise.all([this.session.prepareForReveal(),music]);
    this.musicReady=undefined;
  }
  destroy(): void {
    this.destroyed = true;
    this.musicController.abort();
    this.tileArt.destroy();
    this.previews.clear();
    this.session?.destroy();
    this.session = null;
  }
}
