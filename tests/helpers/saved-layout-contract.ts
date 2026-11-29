import {expect} from 'vitest';
import type {LevelData} from '../../src/levels/LevelTypes';
import {applyRequestedStageUpdates} from '../../src/levels/RequestedStageUpdates';

/** The editor's current published layout takes precedence over obsolete automatic migrations. */
export function expectSavedLayoutToSurvive(source:LevelData):void {
  expect(source.objects.filter(o=>o.type==='goal')).toHaveLength(1);
  expect(new Set(source.objects.map(o=>o.id)).size).toBe(source.objects.length);
  const saved=structuredClone(source);saved.customSaved=true;saved.properties={...saved.properties,userSaved:true};
  saved.spawn.x+=.75;
  const platform=saved.objects.find(o=>o.type==='platform'||o.type==='ramp');if(platform)platform.position.y+=.25;
  saved.objects.push({id:'obj-custom-preservation-contract',type:'decoration',position:{x:91,y:3,z:11},scale:{x:1,y:1,z:1},rotation:{x:0,y:0,z:0},properties:{subType:'bench',hasCollision:false}});
  const expected=structuredClone(saved),updated=applyRequestedStageUpdates(saved,saved.world,saved.level,saved.stage);
  expect(updated.spawn).toEqual(expected.spawn);
  expect(updated.objects).toEqual(expected.objects);
  expect(updated.customSaved).toBe(true);expect(updated.properties?.userSaved).toBe(true);
  expect(applyRequestedStageUpdates(updated,saved.world,saved.level,saved.stage).objects).toEqual(expected.objects);
}
