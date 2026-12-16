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
