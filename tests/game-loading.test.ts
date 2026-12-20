import {AudioManager} from '../src/audio/AudioManager';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {Game} from '../src/game/Game';
import {GameState} from '../src/game/GameState';
import {SpriteTextures} from '../src/rendering/SpriteTextures';
import * as THREE from 'three';
vi.mock('../src/physics/PhysicsWorld',()=>({PhysicsWorld:class {}}));
vi.mock('../src/game/SceneManager',()=>({SceneManager:class {}}));
vi.mock('../src/editor/LevelEditor',()=>({LevelEditor:class {}}));
beforeEach(()=>{
  vi.spyOn(AudioManager,'getInstance').mockReturnValue({playResult:vi.fn(),stopBGM:vi.fn()} as unknown as AudioManager);
  vi.useFakeTimers();
  vi.stubGlobal('requestAnimationFrame',(callback:FrameRequestCallback)=>setTimeout(()=>callback(0),0));
  vi.spyOn(SpriteTextures,'waitForCharacterSkin').mockResolvedValue();
  vi.spyOn(SpriteTextures,'prepareCharacterAvatar').mockResolvedValue({} as HTMLCanvasElement);
  vi.spyOn(SpriteTextures,'prepareLevelAssets').mockResolvedValue();
});
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();vi.restoreAllMocks();});
function setup(){
  // Exercise actual Game entry methods without a GPU or a constructed UI.
  const game=Object.create(Game.prototype) as any,state=new GameState();
  state.selectedCharacter='pao';state.selectedSkin='hp';
  const ui={showLevelLoading:vi.fn(()=>{state.screen='loading';}),beginStageTransition:vi.fn(()=>{state.screen='loading';}),showScreen:vi.fn(screen=>{state.screen=screen;}),showLoadingError:vi.fn()};
  const scenes={scene:new THREE.Scene(),prepareLevel:vi.fn(async()=>{}),loadStage:vi.fn(async()=>{}),loadCustomLevel:vi.fn(),applyLevelEnvironment:vi.fn(async()=>{}),beginStageIntro:vi.fn(),cleanupCurrentStage:vi.fn()};
  Object.assign(game,{state,ui,scenes,physics:{waitForReady:vi.fn(async()=>{})},hud:{setVisible:vi.fn(),setSpectatorMode:vi.fn(),setChromeVisible:vi.fn(),holdTeleport:vi.fn(),releaseTeleport:vi.fn(),clearTeleport:vi.fn()},touchControls:{setVisible:vi.fn(),reset:vi.fn()},input:{reset:vi.fn()},renderer:{render:vi.fn(),prepareScene:vi.fn(async()=>{}),object:{info:{render:{calls:0},memory:{geometries:0,textures:0}}}},camera:{object:{}},editor:null});
  return {game,state,ui,scenes};
}
describe('Game entry is covered until ready',()=>{
  it('keeps outgoing programs until the covered draw and releases them on cancellation',async()=>{
    for(const cancel of [false,true]){
      const {game,scenes}=setup();
      const mesh=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial()),disposed=vi.fn();
      mesh.material.addEventListener('dispose',disposed);
      scenes.scene.add(mesh);
      scenes.loadStage.mockImplementation(async()=>{
        scenes.scene.remove(mesh);
        mesh.material.dispose();
        if(cancel)game.cancelStageLoad();
      });
      const draws:number[]=[];
      game.renderer.render.mockImplementation(()=>draws.push(disposed.mock.calls.length));
      const pending=game.startStage(1,1,2,true);
      await vi.advanceTimersByTimeAsync(100);
      await pending;
      expect(disposed).toHaveBeenCalledOnce();
      expect(draws).toEqual(cancel?[]:[0,1]);
    }
  });
  it('blocks editor entry for non-admin saves before loading or changing screens',async()=>{
    const {game,state,ui}=setup();game.progression={isAdmin:()=>false};
    await game.openEditor();
    expect(state.screen).toBe('title');expect(ui.showScreen).not.toHaveBeenCalled();
    expect(game.hud.setVisible).not.toHaveBeenCalled();
  });
  it('holds gameplay, HUD and intro until readiness and three seconds, and ignores duplicate starts',async()=>{
    const {game,state,ui,scenes}=setup();let ready:()=>void=()=>{};
    game.physics.waitForReady.mockImplementation(()=>new Promise<void>(resolve=>{ready=resolve;}));
    const pending=game.startStage(6,2,1);await game.startStage(6,3,1);
    expect(ui.showLevelLoading).toHaveBeenCalledTimes(1);expect(state.screen).toBe('loading');
    expect(game.hud.setVisible).toHaveBeenLastCalledWith(false);
    await vi.advanceTimersByTimeAsync(10);expect(scenes.loadStage).not.toHaveBeenCalled();
    ready();await vi.advanceTimersByTimeAsync(2989);
    expect(SpriteTextures.waitForCharacterSkin).toHaveBeenCalledWith('pao','hp');
    expect(scenes.loadStage).toHaveBeenCalledTimes(1);expect(scenes.beginStageIntro).not.toHaveBeenCalled();expect(state.elapsedTime).toBe(0);
    await vi.advanceTimersByTimeAsync(1);await pending;
    expect(state.screen).toBe('gameplay');expect(scenes.beginStageIntro).toHaveBeenCalledOnce();expect(game.hud.setVisible).toHaveBeenLastCalledWith(true);
  });
  it('never opens a pending scene after navigation cancels the entry',async()=>{
    const {game,state,scenes}=setup();
    const pending=game.startStage(1,1,1);game.cancelStageLoad();state.screen='title';await pending;
    await vi.advanceTimersByTimeAsync(3000);expect(state.screen).toBe('title');expect(scenes.loadStage).not.toHaveBeenCalled();expect(scenes.beginStageIntro).not.toHaveBeenCalled();
  });
  it('prepares all ten stages at level entry and swaps subsequent stages without a loading cover or three-second delay',async()=>{
    const {game,state,ui,scenes}=setup();
    const first=game.startStage(6,3,1);await vi.advanceTimersByTimeAsync(3000);await first;
    expect(scenes.prepareLevel).toHaveBeenCalledTimes(1);expect(scenes.prepareLevel.mock.calls[0].slice(0,2)).toEqual([6,3]);
    ui.showLevelLoading.mockClear();scenes.beginStageIntro.mockClear();state.screen='victory';
    game.hud.setVisible.mockClear();game.hud.holdTeleport.mockClear();game.hud.releaseTeleport.mockClear();
    const next=game.nextStage();expect(ui.showLevelLoading).not.toHaveBeenCalled();expect(ui.beginStageTransition).toHaveBeenCalledOnce();
    expect(game.hud.holdTeleport).toHaveBeenCalled();expect(game.hud.setVisible).not.toHaveBeenCalledWith(false);
    await vi.advanceTimersByTimeAsync(50);await next;
    expect(state.selectedStage).toBe(2);expect(state.screen).toBe('gameplay');expect(scenes.prepareLevel).toHaveBeenCalledTimes(1);expect(scenes.beginStageIntro).toHaveBeenCalledOnce();
    expect(game.hud.releaseTeleport).toHaveBeenCalledWith(520);expect(game.hud.setChromeVisible).not.toHaveBeenCalledWith(false);
  });
  it('shows the full three-second cover again when moving to a different level',async()=>{
    const {game,state,ui}=setup();state.selectedWorld=5;state.selectedLevel=2;state.selectedStage=10;
    const next=game.nextStage();expect(ui.showLevelLoading).toHaveBeenCalledWith(5,3,1);
    await vi.advanceTimersByTimeAsync(2999);expect(state.screen).toBe('loading');
    await vi.advanceTimersByTimeAsync(1);await next;expect(state.screen).toBe('gameplay');
  });
  it('uses the same complete loading flow for an editor playtest and preserves its custom data',async()=>{
    const {game,state,scenes}=setup(),data={world:5,level:4,stage:1,name:'User-saved stage'};
    const editor={destroy:vi.fn()};game.editor=editor;
    game.playtestCustomLevel(data);expect(state.screen).toBe('loading');expect(editor.destroy).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(3000);
    expect(scenes.loadCustomLevel).toHaveBeenCalledWith(data,{deferIntro:true});expect(scenes.loadStage).not.toHaveBeenCalled();
    expect(state.screen).toBe('gameplay');expect(scenes.beginStageIntro).toHaveBeenCalledOnce();
  });
});


describe('independent level attempts',()=>{
  it('clears the old run when testing an advanced editor stage and preserves only its continuation',async()=>{
    const {game,state}=setup();
    state.levelRunCollectibles=95;state.levelRunTime=120;state.runStageCollectibles[1]=10;state.runStageTimes[1]=12;
    game.playtestCustomLevel({world:1,level:2,stage:7,objects:[]});
    await vi.runAllTimersAsync();
    expect(state.levelRunCollectibles).toBe(0);expect(state.runStageTimes).toEqual([]);
    state.levelRunCollectibles=8;state.runStageCollectibles[7]=8;state.runStageTimes[7]=10;
    const pending=game.startStage(1,2,8,true);await vi.runAllTimersAsync();await pending;
    expect(state.levelRunCollectibles).toBe(8);expect(state.runStageCollectibles[7]).toBe(8);
  });
  it('does not mark skipped stages as completed when starting near the end',async()=>{
    const {game,state}=setup();state.selectedStage=10;state.runStageTimes[10]=8;state.runStageCollectibles[10]=5;
    state.levelRunCollectibles=5;state.levelRunTime=8;
    game.progression={completeStage:vi.fn(),recordLevelCompletion:vi.fn()};game.onStageClear();
    expect(game.progression.completeStage).toHaveBeenCalledTimes(1);
    expect(game.progression.completeStage).toHaveBeenCalledWith(1,1,10,8,5);
    expect(game.progression.recordLevelCompletion).toHaveBeenCalledWith(1,1,8,5,'pao',{fullRun:false,deaths:0});
    expect(game.hud.holdTeleport).toHaveBeenCalled();expect(game.hud.setChromeVisible).toHaveBeenCalledWith(false);
    await vi.advanceTimersByTimeAsync(30);
    expect(game.hud.releaseTeleport).toHaveBeenCalledWith(620);
    await vi.advanceTimersByTimeAsync(800);
    expect(game.hud.setVisible).toHaveBeenLastCalledWith(false);
  });
  it('subtracts the current stage prizes before a manual stage restart',()=>{
    const {game,state,scenes}=setup();state.levelRunCollectibles=30;state.stageCollectibles=8;
    Object.assign(scenes,{restartCurrentStage:vi.fn(()=>state.resetStage())});game.restartStage();
    expect(state.levelRunCollectibles).toBe(22);expect(state.stageCollectibles).toBe(0);
  });
});


it('keeps the loading cover until all level data and GPU preparation have completed',async()=>{
  const {game,state,scenes}=setup();let levelReady:()=>void=()=>{},gpuReady:()=>void=()=>{};
  scenes.prepareLevel.mockImplementation(()=>new Promise<void>(resolve=>{levelReady=resolve;}));
  game.renderer.prepareScene.mockImplementation(()=>new Promise<void>(resolve=>{gpuReady=resolve;}));
  const pending=game.startStage(8,4,1);await vi.advanceTimersByTimeAsync(4000);
  expect(state.screen).toBe('loading');expect(scenes.loadStage).not.toHaveBeenCalled();
  levelReady();await vi.advanceTimersByTimeAsync(0);
  expect(scenes.loadStage).toHaveBeenCalledOnce();expect(game.renderer.prepareScene).toHaveBeenCalledOnce();
  expect(scenes.beginStageIntro).not.toHaveBeenCalled();expect(state.screen).toBe('loading');
  gpuReady();await vi.runAllTimersAsync();await pending;expect(state.screen).toBe('gameplay');
});
