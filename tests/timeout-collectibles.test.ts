import { expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { SceneManager } from '../src/game/SceneManager';
import { GameState } from '../src/game/GameState';
import type { LevelData } from '../src/levels/LevelTypes';

vi.mock('../src/player/Player',()=>({Player:class {object=new THREE.Group();}}));

it('keeps collected objects hidden and all counters intact across repeated timeout rebuilds, but clears them for a new run',()=>{
  const state=new GameState();
  state.stageCollectibles=2;state.levelRunCollectibles=7;state.collectibles=7;state.score=700;
  const objects=()=>['a','b','c'].map(id=>({id,collected:false,mesh:new THREE.Object3D()}));
  const old=objects();
  for(const item of old)if(item.id!=='b'){item.collected=true;item.mesh.visible=false;}
  const scene=Object.create(SceneManager.prototype) as any;
  const build=vi.fn(()=>({group:new THREE.Group(),collectibles:objects(),collidableMeshes:[],spawnPoint:new THREE.Vector3()}));
  const hud={clearBanner:vi.fn(),setBombLimit:vi.fn(),setItemIcon:vi.fn(),setStageInfo:vi.fn(),update:vi.fn()};
  const audio={startBGM:vi.fn(),startLevel:vi.fn()};
  Object.assign(scene,{
    context:{state,hud,physics:{},camera:{setCinematicTramMode:vi.fn(),setBusView:vi.fn(),setSideView:vi.fn()},progression:{getSelectedSkin:()=> 'normal',getBallFinish:()=> 'normal',getLevelMaxCollectibles:()=>100}},
    scene:new THREE.Scene(),currentLevel:{collectibles:old},levelBuilder:{build},audio,
    cleanupCurrentStage:()=>{scene.currentLevel=null;},configureBusCamera:vi.fn(),
    applyLevelEnvironment:vi.fn(),checkAndApplyPitchBlackMode:vi.fn(),contactShadows:{bind:vi.fn()},startIntroAnimation:vi.fn(),
  });
  const data={world:1,level:1,stage:1,id:'retry-test',name:'test',objects:[]} as unknown as LevelData;
  const retry=()=>scene.loadCustomLevel(data,{preserveMusic:true,preserveCollectibles:true});
  retry();
  expect(scene.currentLevel.collectibles.map((item:any)=>[item.id,item.collected,item.mesh.visible]))
    .toEqual([['a',true,false],['b',false,true],['c',true,false]]);
  expect([state.stageCollectibles,state.levelRunCollectibles,state.collectibles,state.score,state.lives])
    .toEqual([2,7,7,700,5]);
  expect(scene.stageClock.elapsed).toBe(0);
  expect(audio.startBGM).not.toHaveBeenCalled();expect(audio.startLevel).not.toHaveBeenCalled();
  const remaining=scene.currentLevel.collectibles.find((item:any)=>item.id==='b');
  remaining.collected=true;remaining.mesh.visible=false;state.addCollectible();
  retry();
  expect(scene.currentLevel.collectibles.every((item:any)=>item.collected&&!item.mesh.visible)).toBe(true);
  expect([state.stageCollectibles,state.levelRunCollectibles,state.collectibles,state.score,state.lives])
    .toEqual([3,8,8,800,5]);
  state.resetLevelRun();scene.loadCustomLevel(data);
  expect(scene.currentLevel.collectibles.every((item:any)=>!item.collected&&item.mesh.visible)).toBe(true);
  expect(state.levelRunCollectibles).toBe(0);expect(state.stageCollectibles).toBe(0);
});
