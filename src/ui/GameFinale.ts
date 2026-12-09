import "../styles/finale.css";
import type { GameState } from "../game/GameState";
import type { ProgressionManager } from "../progression/ProgressionManager";
import { getCharacterById } from "../player/Characters";
import {
  getCharacterSkin,
  characterSpritePath,
} from "../player/CharacterSkins";
import { MEDALS, MEDAL_NAMES, MEDAL_COLORS } from "../features/rewards/Medals";
export function finaleTime(seconds: number): string {
  const whole = Math.floor(Number.isFinite(seconds) ? Math.max(0, seconds) : 0);
  return [Math.floor(whole / 3600), Math.floor(whole / 60) % 60, whole % 60]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}
/** Loaded only for the ending. The hero uses existing happy artwork and compositor animation. */
export function renderGameFinale(
  root: HTMLElement,
  state: GameState,
  progression: ProgressionManager,
  worlds: () => void,
  menu: () => void,
): void {
  const summary = progression.getFinalSummary(),
    character = getCharacterById(state.selectedCharacter),
    skin = getCharacterSkin(state.selectedCharacter, state.selectedSkin),
    medalCount = Object.values(summary.medals).reduce(
      (sum, value) => sum + value,
      0,
    );
  root.innerHTML = `<section class="screen game-clear-screen"><div class="modal-card finale-card" role="region" aria-label="Final y créditos de Mega RAMP">
  <header class="finale-heading"><p class="finale-eyebrow">EL VIAJE COMPLETO</p><h1>¡LO HAS CONSEGUIDO!</h1><p>De Villamanta a las auroras de Noruega. Gracias por llegar hasta aquí.</p></header>
  <div class="finale-body"><figure class="finale-hero"><div class="finale-character"><img src="${characterSpritePath(state.selectedCharacter, state.selectedSkin, "happy")}" alt="${character.name} celebrando" width="260" height="320" decoding="async"><span class="finale-character-shadow" aria-hidden="true"></span></div><figcaption><strong>${character.name}</strong><span>${skin.name}</span></figcaption></figure>
   <div class="finale-stats"><div class="finale-time"><strong>${finaleTime(summary.bestTime)}</strong><span>Suma de récords de nivel</span></div><div><strong>${summary.stages}/320</strong><span>Etapas superadas</span></div><div><strong>${summary.collectibles}/3200</strong><span>Coleccionables totales</span></div><div><strong>${medalCount}/128</strong><span>Medallas conseguidas</span></div><div><strong>${summary.clears}</strong><span>Niveles superados en total</span></div></div></div>
  <div class="finale-medals" aria-label="Recuento de medallas">${MEDALS.map((medal) => `<span style="--medal-color:${MEDAL_COLORS[medal]}"><b aria-hidden="true">★</b> ${summary.medals[medal]} ${MEDAL_NAMES[medal]}</span>`).join("")}</div>
  <div class="finale-credits"><h2>Créditos</h2><p><strong>MEGA RAMP</strong> · Una aventura creada con cariño.<br>Rony · Adri · Misi · Pao</p><p>Motor gráfico: Three.js · Física: Rapier<br>Creado por Adrián Alonso Sánchez.</p><p>Gracias por jugar. Siempre queda un récord que superar.</p></div>
  <footer class="finale-actions"><button class="btn btn-main" id="finale-worlds">Seguir explorando</button><button class="btn btn-secondary" id="finale-menu">Volver al menú</button></footer>
 </div></section>`;
  root.querySelector("#finale-worlds")?.addEventListener("click", worlds);
  root.querySelector("#finale-menu")?.addEventListener("click", menu);
}
