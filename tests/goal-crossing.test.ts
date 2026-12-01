import {describe,expect,it} from 'vitest';
import {Vector3,Quaternion,Euler} from 'three';
import {crossesGoalOpening} from '../src/game/GoalCrossing';

describe('continuous portal detection',()=>{
  it.each([30,60,120])('detects a fast crossing between frames at %i FPS',fps=>{
    const before=new Vector3(.3,1,100/fps/2),after=new Vector3(.3,1,-100/fps/2);
    expect(crossesGoalOpening(before,after)).toBe(true);
    expect(crossesGoalOpening(after,before)).toBe(true);
  });
  it('rejects crossings outside the posts, above the frame, and diagonally around a post',()=>{
    expect(crossesGoalOpening(new Vector3(2,1,5),new Vector3(2,1,-5))).toBe(false);
    expect(crossesGoalOpening(new Vector3(0,4,5),new Vector3(0,4,-5))).toBe(false);
    expect(crossesGoalOpening(new Vector3(0,1,5),new Vector3(6,1,-1))).toBe(false);
    expect(crossesGoalOpening(new Vector3(0,1,5),new Vector3(0,1,2))).toBe(false);
  });
  it.each([30,60,120])('detects crossings across the wide river finish at %i FPS without widening other goals',fps=>{
    const halfWidth=25/2-.06,distance=100/3.6/fps;
    for(const x of [-11.5,0,11.5])expect(crossesGoalOpening(new Vector3(x,1,distance),new Vector3(x,1,-distance),halfWidth)).toBe(true);
    expect(crossesGoalOpening(new Vector3(12.6,1,4),new Vector3(12.6,1,-4),halfWidth)).toBe(false);
    expect(crossesGoalOpening(new Vector3(0,4,4),new Vector3(0,4,-4),halfWidth)).toBe(false);
    expect(crossesGoalOpening(new Vector3(11.5,1,4),new Vector3(11.5,1,-4))).toBe(false);
  });
  it('accepts the added lateral opening of the 20% wider SuperBajada goal',()=>{
    const halfWidth=2.96*1.2/2-.06;
    for(const x of [-1.65,1.65]) {
      expect(crossesGoalOpening(new Vector3(x,1,3),new Vector3(x,1,-3),halfWidth)).toBe(true);
      expect(crossesGoalOpening(new Vector3(x,1,3),new Vector3(x,1,-3))).toBe(false);
    }
    expect(crossesGoalOpening(new Vector3(1.8,1,3),new Vector3(1.8,1,-3),halfWidth)).toBe(false);
  });
  it('works with the local coordinates of a tilted, rotated and moving portal',()=>{
    const rotation=new Quaternion().setFromEuler(new Euler(.4,1.2,.2)),inverse=rotation.clone().invert();
    const oldOrigin=new Vector3(30,7,-12),newOrigin=oldOrigin.clone().add(new Vector3(2,0,0));
    const before=new Vector3(0,1,4).applyQuaternion(rotation).add(oldOrigin);
    const after=new Vector3(0,1,-4).applyQuaternion(rotation).add(newOrigin);
    expect(crossesGoalOpening(before.sub(oldOrigin).applyQuaternion(inverse),after.sub(newOrigin).applyQuaternion(inverse))).toBe(true);
  });
});
