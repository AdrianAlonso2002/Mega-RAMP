import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {UIManager} from '../src/ui/UIManager';
import {optionalReadiness} from '../src/ui/OptionalReadiness';

const compact=(value:string)=>value.replace(/\s+/g,'');
// Compare code by tokens, not by formatting or line breaks.
const hasCode=(source:string,snippet:string)=>compact(source).includes(compact(snippet));
const lacksCode=(source:string,snippet:string)=>!hasCode(source,snippet);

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

it('returns offline level loading to the title and cancels the online retry',()=>{
  const ui=readFileSync('src/ui/UIManager.ts','utf8');
  const game=readFileSync('src/game/Game.ts','utf8');
  expect(hasCode(ui,'cancel?.();this.returnToTitleFromLoading()')).toBe(true);
  expect(hasCode(ui,'showLoadingError(retry??')).toBe(true);
  expect(hasCode(game,'this.offlineLevelRetry=undefined')).toBe(true);
  expect(hasCode(game,"window.removeEventListener('online',this.offlineLevelRetry)")).toBe(true);
});

it('preloads E5 and level music and skips next-level prefetch offline',()=>{
  const audio=readFileSync('src/audio/AudioManager.ts','utf8');
  const game=readFileSync('src/game/Game.ts','utf8');
  expect(hasCode(audio,'precacheLevelMusic')).toBe(true);
  expect(hasCode(audio,"musicFileForId('stage_collectibles')")).toBe(true);
  expect(game).toMatch(/if\s*\(\s*nextWorld\s*<=\s*8\s*&&\s*navigator\.onLine\s*&&\s*worker\s*\)\s*\{\s*const\s+cancelIdle\s*=\s*scheduleIdleWork/);
  expect(hasCode(game,"worker.postMessage({ type: 'prefetch-level'")).toBe(true);
  expect(hasCode(game,"worker.postMessage({ type: 'cancel-level-prefetch'")).toBe(true);
});

it('uses the short level-complete action and gives mobile stats full width without rewards',()=>{
  const ui=readFileSync('src/ui/UIManager.ts','utf8');
  const css=readFileSync('src/styles/rewards.css','utf8');
  expect(lacksCode(ui,'Siguiente Nivel Desbloqueado')).toBe(true);
  expect(hasCode(ui,'Volver a Selección de Niveles')).toBe(true);
  expect(hasCode(css,'grid-column:1/-1;width:100%;box-sizing:border-box')).toBe(true);
});

it('keeps world and level sidebar images in the DOM offline',()=>{
  const map=readFileSync('src/ui/OverworldMap.ts','utf8');
  expect(hasCode(map,'<img class="level-art-icon"')).toBe(true);
  expect(hasCode(map,'<img src="${node.image}"')).toBe(true);
  expect(lacksCode(map,"navigator.onLine!==false?`<img")).toBe(true);
});

it('preloads all world and level map art before revealing worlds',()=>{
  const ui=readFileSync('src/ui/UIManager.ts','utf8');
  expect(hasCode(ui,"assetUrl('/assets/maps/overworld_master.jpg')")).toBe(true);
  expect(hasCode(ui,'world${world}.jpg')).toBe(true);
  expect(hasCode(ui,'world${world}level${level}.jpg')).toBe(true);
});

it('keeps a completed offline stage saved locally and reuses the loaded builder',()=>{
  const scene=readFileSync('src/game/SceneManager.ts','utf8');
  const game=readFileSync('src/game/Game.ts','utf8');
  const progression=readFileSync('src/progression/ProgressionManager.ts','utf8');
  expect(hasCode(scene,'if(this.levelBuilder&&this.builderClass)return Promise.resolve();')).toBe(true);
  expect(hasCode(game,'continuation&&(typeof navigator')).toBe(true);
  expect(hasCode(progression,'completeStage')).toBe(true);
  expect(hasCode(progression,'this.save();')).toBe(true);
});

it('continues stage-to-stage offline without cloud menu transitions',()=>{
  const game=readFileSync('src/game/Game.ts','utf8');
  expect(hasCode(game,'continuation&&(typeof navigator')).toBe(true);
  expect(lacksCode(game,"if(typeof navigator!=='undefined'&&navigator.onLine===false&&stage===1)")).toBe(true);
  expect(hasCode(game,"window.removeEventListener('online',retry)")).toBe(true);
});

it('uses the normal level loading screen instead of cloud curtains offline',()=>{
  const game=readFileSync('src/game/Game.ts','utf8');
  const ui=readFileSync('src/ui/UIManager.ts','utf8');
  expect(hasCode(game,"window.addEventListener('online',retry")).toBe(true);
  expect(lacksCode(game,'offlineTransition')).toBe(true);
  expect(hasCode(ui,'showLoadingError(retry??(()=>window.location.reload())')).toBe(true);
  expect(hasCode(ui,'showOfflineLevelNotice(world=1,level=1,stage=1,retry?:()=>void,cancel?:()=>void):void')).toBe(true);
});

it('registers the offline level retry in Game instead of cloud curtains',()=>{
  const game=readFileSync('src/game/Game.ts','utf8');
  const ui=readFileSync('src/ui/UIManager.ts','utf8');
  expect(hasCode(game,"window.addEventListener('online',retry")).toBe(true);
  expect(hasCode(game,'this.startStage(world,level,stage,continuation)')).toBe(true);
  expect(hasCode(ui,'showOfflineLevelNotice(world=1,level=1,stage=1,retry?:()=>void,cancel?:()=>void)')).toBe(true);
});

it('keeps the original minigame preparation as the retry callback',()=>{
  const ui=readFileSync('src/ui/UIManager.ts','utf8');
  expect(hasCode(ui,'const retry=()=>{')).toBe(true);
  expect(hasCode(ui,'await prepare();')).toBe(true);
  expect(lacksCode(ui,"this.clouds?.showRetry(()=>{void this.showScreen('minigames')")).toBe(true);
  expect(hasCode(ui,"this.displayedScreen!=='minigames'")).toBe(true);
});

it('retries through MinigameHub instead of returning to the hub menu',()=>{
  const hub=readFileSync('src/features/minigames/MinigameHub.ts','utf8');
  const ui=readFileSync('src/ui/UIManager.ts','utf8');
  expect(hasCode(hub,'retryOfflineStart(): void')).toBe(true);
  expect(hasCode(hub,'retryOfflineExit(): void')).toBe(true);
  expect(hasCode(hub,"void this.navigate('forward'")).toBe(true);
  expect(hasCode(ui,'this.minigameHub?.retryOfflineStart();')).toBe(true);
  expect(lacksCode(ui,"showScreen('minigames')});")).toBe(true);
});

it('re-enables the selected minigame button and resets starting state after an offline refusal',()=>{
  const hub=readFileSync('src/features/minigames/MinigameHub.ts','utf8');
  expect(hasCode(hub,'button.disabled=false;')).toBe(true);
  expect(hasCode(hub,'this.starting=false;')).toBe(true);
  expect(hasCode(hub,"throw new Error('Minijuego no disponible sin conexión.')")).toBe(true);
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
