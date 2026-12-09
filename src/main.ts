import "./styles/main.css";
import "./styles/menu.css";
import "./styles/world-map.css";
import "./styles/cloud-transition.css";
import "./styles/gameplay-polish.css";
import "./styles/mobile-ui.css";
import "./styles/rewards.css";
import "./styles/interface-motion.css";

import { Game } from "./game/Game";

const normalTitle = document.title;
const updateTabTitle = () => {
  document.title = document.hidden || !document.hasFocus()
    ? "¡Mega RAMP te espera!"
    : normalTitle;
};
document.addEventListener("visibilitychange", updateTabTitle);
window.addEventListener("blur", updateTabTitle);
window.addEventListener("focus", updateTabTitle);

const root = document.querySelector<HTMLDivElement>("#app");

if (!root) {
  throw new Error("Application root was not found.");
}

const game = new Game(root);

game.start();

window.addEventListener("beforeunload", () => {
  game.destroy();
});
