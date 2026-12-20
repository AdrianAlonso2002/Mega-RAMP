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

if(import.meta.env.PROD && 'serviceWorker' in navigator && window.isSecureContext){
  // The first page may have requested title images before the worker took control.
  if(!navigator.serviceWorker.controller){
    navigator.serviceWorker.addEventListener('controllerchange',()=>{
      const activated=performance.now();
      const seen=new Set<string>();
      const remember=(entries:PerformanceEntry[])=>{
        for(const entry of entries){
          const url=new URL(entry.name);
          if(entry.startTime>activated || url.origin!==location.origin || seen.has(entry.name))continue;
          if(!/\/assets\/(characters|maps)\/.*[.](png|jpg|webp)$/i.test(url.pathname))continue;
          seen.add(entry.name);
          void fetch(entry.name,{cache:'force-cache',priority:'low'}).catch(()=>{});
        }
      };
      const observer=new PerformanceObserver(list=>remember(list.getEntries()));
      observer.observe({entryTypes:['resource']});
      remember(performance.getEntriesByType('resource'));
      setTimeout(()=>observer.disconnect(),5000);
    },{once:true});
  }
  void navigator.serviceWorker.register('./game-cache.js',{updateViaCache:'none'}).catch(error=>{
    console.warn('Caché local no disponible',error);
  });
}
game.start();

// Never destroy a page that the browser keeps in the back/forward cache: it is
// restored alive and would come back with no canvas. Real unloads still release GPU memory.
window.addEventListener("pagehide", (event) => {
  if (!event.persisted) game.destroy();
});
