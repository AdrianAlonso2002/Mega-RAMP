import {describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {SceneManager} from '../src/game/SceneManager';

function outroFixture(context:unknown) {
  return Object.assign(Object.create(SceneManager.prototype),{
    context,player:{getPosition:()=>new THREE.Vector3()},isOutroActive:true,outroTime:0,outroDuration:2.1,
    outroStartAngle:0,outroStartRadius:6,outroStartHeight:3,
    outroTarget:new THREE.Vector3(),
  });
}

describe('goal outro pause lifecycle',()=>{
  it('limits small preparation steps and never starts a large model in the same frame',()=>{
    const scene=outroFixture({});
    const next=vi.fn().mockReturnValue({done:false,value:2});
    Object.assign(scene,{isOutroActive:false,currentLevel:{},currentLevelData:{stage:1},
      levelBuilder:{},nextWork:{next},nextBudget:2});
    const clock=vi.spyOn(performance,'now').mockReturnValue(0);
    try {
      scene.prepareNextSlice(10);
      expect(next).toHaveBeenCalledTimes(4);
      next.mockReturnValueOnce({done:false,value:12});
      scene.prepareNextSlice(14);
      scene.prepareNextSlice(11);
      expect(next).toHaveBeenCalledTimes(5);
      scene.prepareNextSlice(13);
      expect(next).toHaveBeenCalledTimes(6);
      clock.mockReturnValueOnce(0).mockReturnValue(1.2);
      scene.prepareNextSlice(10);
      expect(next).toHaveBeenCalledTimes(7);
    } finally {clock.mockRestore();}
  });
  it('respects the next part budget and stops before the celebration',()=>{
    const scene=outroFixture({});
    const next=vi.fn().mockReturnValueOnce({done:false,value:12}).mockReturnValue({done:true});
    const prepareNext=vi.fn(()=>({}));
    Object.assign(scene,{currentLevel:{},currentLevelData:{world:2,level:3,stage:9},
      preparedLevel:{prepareNext},levelBuilder:{prepareNext:()=>({next})},nextBudget:4});
    scene.prepareNextSlice(15);
    expect(prepareNext).not.toHaveBeenCalled();
    scene.isOutroActive=false;
    scene.prepareNextSlice(5);
    expect(prepareNext).toHaveBeenCalledWith(2,3,10);
    scene.prepareNextSlice(5);
    scene.prepareNextSlice(8);
    expect(next).toHaveBeenCalledTimes(1);
    scene.prepareNextSlice(13);
    scene.prepareNextSlice(13);
    expect(next).toHaveBeenCalledTimes(2);
  });
  it('updates the visible stage without re-writing the completed HUD or updating after transition',()=>{
    const update=vi.fn(), hudUpdate=vi.fn(), onStageClear=vi.fn();
    const scene=outroFixture({state:{screen:'gameplay'},camera:{object:new THREE.PerspectiveCamera()},
      hud:{update:hudUpdate,holdTeleport:vi.fn()},onStageClear});
    scene.currentLevel={update};
    scene.update(.05);
    expect(update).toHaveBeenCalledWith(.05,false,undefined,undefined,true);
    expect(hudUpdate).not.toHaveBeenCalled();
    scene.outroTime=2.09;
    scene.update(.05);
    expect(update).toHaveBeenCalledTimes(1);
    expect(onStageClear).toHaveBeenCalledTimes(1);
  });
  it('does not schedule a wall-clock stage transition',()=>{
    const setTimeout=vi.fn();vi.stubGlobal('window',{setTimeout});
    const context={camera:{object:{position:new THREE.Vector3(5,3,0)}},hud:{setUnderwater:vi.fn()}};
    const scene=outroFixture(context);
    scene.startOutroAnimation();
    expect(setTimeout).not.toHaveBeenCalled();
  });

  it('completes only when the cinematic clock reaches 2.1 seconds, exactly once',()=>{
    const onStageClear=vi.fn(),holdTeleport=vi.fn();
    const context={
      camera:{object:{position:{set:vi.fn()},lookAt:vi.fn()}},
      hud:{holdTeleport},onStageClear,
    };
    const scene=outroFixture(context);
    scene.updateOutroCamera(1);
    scene.updateOutroCamera(1);
    expect(scene.outroTime).toBe(2);expect(onStageClear).not.toHaveBeenCalled();
    scene.updateOutroCamera(.1);
    expect(onStageClear).toHaveBeenCalledTimes(1);expect(holdTeleport).toHaveBeenCalledTimes(1);
    expect(scene.isOutroActive).toBe(false);
    scene.updateOutroCamera(1);
    expect(onStageClear).toHaveBeenCalledTimes(1);
  });
});
