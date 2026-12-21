import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {UIManager} from '../src/ui/UIManager';
import {optionalReadiness} from '../src/ui/OptionalReadiness';

beforeEach(()=>vi.useFakeTimers());
afterEach(()=>{vi.useRealTimers();vi.restoreAllMocks();});

it('covers the return from character selection to pause and waits for its assets',async()=>{
  const ui=Object.create(UIManager.prototype) as any;
  const root={inert:false,setAttribute:vi.fn(),removeAttribute:vi.fn(),querySelector:()=>null};
  let ready:()=>void=()=>{};
  const wait=vi.fn(()=>new Promise<void>(resolve=>{ready=resolve;}));
  const clouds={active:false,run:vi.fn(async(_direction:string,prepare:(signal:AbortSignal)=>Promise<void>)=>{await prepare(new AbortController().signal);})};
  Object.assign(ui,{root,clouds,displayedScreen:'character-select',renderScreen:vi.fn(),waitForScreenAssets:wait});
  ui.showScreen('pause');expect(clouds.run).toHaveBeenCalledWith('back',expect.any(Function),false);
  expect(root.inert).toBe(true);expect(wait).toHaveBeenCalledWith('pause',expect.any(AbortSignal));
  ui.setRotationCovered(true);
  ui.setRotationCovered(false);
  expect(root.inert).toBe(true);
  ui.setRotationCovered(true);
  ready();
  await vi.runAllTimersAsync();
  expect(root.inert).toBe(true);
  ui.setRotationCovered(false);
  expect(root.inert).toBe(false);
});

it('blocks character, world and minigame sections after clouds cover the old screen when offline',async()=>{
  vi.stubGlobal('navigator',{onLine:false});
  const ui=Object.create(UIManager.prototype) as any;
  const root={inert:false,setAttribute:vi.fn(),removeAttribute:vi.fn(),querySelector:()=>null};
  const clouds={active:false,run:vi.fn(async(_direction:string,prepare:(signal:AbortSignal)=>Promise<void>)=>{await prepare(new AbortController().signal);}),showRetry:vi.fn()};
  Object.assign(ui,{root,clouds,displayedScreen:'title',renderScreen:vi.fn(),waitForScreenAssets:vi.fn()});
  ui.showScreen('world-select');
  await vi.runAllTimersAsync();
  expect(clouds.run).toHaveBeenCalledWith('forward',expect.any(Function),false);
  expect(clouds.showRetry).toHaveBeenCalledOnce();
  expect(ui.renderScreen).not.toHaveBeenCalled();
});

it('returns offline level loading to the title and cancels the online retry',async()=>{
  const {readFileSync}=await import('node:fs');
  const ui=readFileSync('src/ui/UIManager.ts','utf8');
  const game=readFileSync('src/game/Game.ts','utf8');
  expect(ui).toContain('cancel?.();this.returnToTitleFromLoading()');
  expect(ui).toContain("showLoadingError(retry??");
  expect(game).toContain('this.offlineLevelRetry=undefined');
  expect(game).toContain('window.removeEventListener(\'online\',this.offlineLevelRetry)');
});

it('preloads E5 and level music and skips next-level prefetch offline',async()=>{

  const {readFileSync}=await import('node:fs');
  const audio=readFileSync('src/audio/AudioManager.ts','utf8');
  const game=readFileSync('src/game/Game.ts','utf8');
  expect(audio).toContain('precacheLevelMusic');
  expect(audio).toContain("musicFileForId('stage_collectibles')");
  expect(game).toMatch(/if\s*\(nextWorld <= 8 && navigator\.onLine && worker\)\s*\{\s*const cancelIdle = scheduleIdleWork/);
  expect(game).toContain("worker.postMessage({ type: 'prefetch-level'");
  expect(game).toContain("worker.postMessage({ type: 'cancel-level-prefetch'");
});

it('uses the short level-complete action and gives mobile stats full width without rewards',async()=>{
  const {readFileSync}=await import('node:fs');
  const ui=readFileSync('src/ui/UIManager.ts','utf8');
  const css=readFileSync('src/styles/rewards.css','utf8');
  expect(ui).not.toContain('Siguiente Nivel Desbloqueado');
  expect(ui).toContain('Volver a Selección de Niveles');
  expect(css).toContain('grid-column:1/-1;width:100%;box-sizing:border-box');
});

it('keeps world and level sidebar images in the DOM offline',async()=>{
  const {readFileSync}=await import('node:fs');
  const map=readFileSync('src/ui/OverworldMap.ts','utf8');
  expect(map).toContain('<img class="level-art-icon"');
  expect(map).toContain('<img src="${node.image}"');
  expect(map).not.toContain("navigator.onLine!==false?`<img");
});

it('preloads all world and level map art before revealing worlds',async()=>{
  const {readFileSync}=await import('node:fs');
  const ui=readFileSync('src/ui/UIManager.ts','utf8');
  expect(ui).toContain("assetUrl('/assets/maps/overworld_master.jpg')");
  expect(ui).toContain('world${world}.jpg');
  expect(ui).toContain('world${world}level${level}.jpg');
});

it('keeps a completed offline stage saved locally and reuses the loaded builder',async()=>{
  const {readFileSync}=await import('node:fs');
  const scene=readFileSync('src/game/SceneManager.ts','utf8');
  const game=readFileSync('src/game/Game.ts','utf8');
  const progression=readFileSync('src/progression/ProgressionManager.ts','utf8');
  expect(scene).toContain('if(this.levelBuilder&&this.builderClass)return Promise.resolve();');
  expect(game).toContain('continuation&&(typeof navigator');
  expect(progression).toContain('completeStage');
  expect(progression).toContain('this.save();');
});

it('continues stage-to-stage offline without cloud menu transitions',async()=>{
  const {readFileSync}=await import('node:fs');
  const game=readFileSync('src/game/Game.ts','utf8');
  expect(game).toContain('continuation&&(typeof navigator');
  expect(game).not.toContain("if(typeof navigator!=='undefined'&&navigator.onLine===false&&stage===1)");
  expect(game).toContain('window.removeEventListener(\'online\',retry)');
});

it('uses the normal level loading screen instead of cloud curtains offline',async()=>{
  const {readFileSync}=await import('node:fs');
  const game=readFileSync('src/game/Game.ts','utf8');
  const ui=readFileSync('src/ui/UIManager.ts','utf8');
  expect(game).toContain("window.addEventListener('online',retry");
  expect(game).not.toContain('offlineTransition');
  expect(ui).toContain('showLoadingError(retry??(()=>window.location.reload())');
  expect(ui).toContain('showOfflineLevelNotice(world=1,level=1,stage=1,retry?:()=>void,cancel?:()=>void):void');
});

it('registers the offline level retry in Game instead of cloud curtains',async()=>{
  const {readFileSync}=await import('node:fs');
  const game=readFileSync('src/game/Game.ts','utf8');
  const ui=readFileSync('src/ui/UIManager.ts','utf8');
  expect(game).toContain("window.addEventListener('online',retry");
  expect(game).toContain('this.startStage(world,level,stage,continuation)');
  expect(ui).toContain("showOfflineLevelNotice(world=1,level=1,stage=1,retry?:()=>void,cancel?:()=>void)");
});

it('keeps the original minigame preparation as the retry callback',async()=>{
  const source=await import('node:fs').then(({readFileSync})=>readFileSync('src/ui/UIManager.ts','utf8'));
  expect(source).toContain('const retry=()=>{');
  expect(source).toContain('await prepare();');
  expect(source).not.toContain("this.clouds?.showRetry(()=>{void this.showScreen('minigames')");
  expect(source).toContain("this.displayedScreen!=='minigames'");
});

it('retries through MinigameHub instead of returning to the hub menu',async()=>{
  const {readFileSync}=await import('node:fs');
  const hub=readFileSync('src/features/minigames/MinigameHub.ts','utf8');
  const ui=readFileSync('src/ui/UIManager.ts','utf8');
  expect(hub).toContain('retryOfflineStart(): void');
  expect(hub).toContain('retryOfflineExit(): void');
  expect(hub).toContain("void this.navigate('forward'");
  expect(ui).toContain('this.minigameHub?.retryOfflineStart();');
  expect(ui).not.toContain('showScreen(\'minigames\')});');
});

it('re-enables the selected minigame button and resets starting state after an offline refusal',async()=>{
  const {readFileSync}=await import('node:fs');
  const source=readFileSync('src/features/minigames/MinigameHub.ts','utf8');
  expect(source).toContain('button.disabled=false;');
  expect(source).toContain('this.starting=false;');
  expect(source).toContain("throw new Error('Minijuego no disponible sin conexión.')");
});

it('does not leave optional font decoding waiting forever on an installed mobile app',async()=>{
  let ready=false;const pending=optionalReadiness(new Promise(()=>{}),new AbortController().signal).then(()=>{ready=true;});
  await vi.advanceTimersByTimeAsync(4999);expect(ready).toBe(false);
  await vi.advanceTimersByTimeAsync(1);await pending;expect(ready).toBe(true);expect(vi.getTimerCount()).toBe(0);
});

it('cancels optional UI waits immediately when navigating away',async()=>{
  const controller=new AbortController();const pending=optionalReadiness(new Promise(()=>{}),controller.signal);
  controller.abort();await pending;expect(vi.getTimerCount()).toBe(0);
});
