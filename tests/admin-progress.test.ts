import {afterEach,expect,it,vi} from 'vitest';
import {ProgressionManager} from '../src/progression/ProgressionManager';
import {readProgressBackup,validateProgress} from '../src/progression/ProgressBackup';

afterEach(()=>vi.unstubAllGlobals());
function storage(){
  const values=new Map<string,string>();
  vi.stubGlobal('localStorage',{getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>values.set(key,value)});
  return values;
}
it('defaults to non-admin and migrates legacy saves without the field',()=>{
  const values=storage(),p=new ProgressionManager();
  expect(p.isAdmin()).toBe(false);expect(readProgressBackup(p.exportBackup()).admin).toBe(false);
  expect(p.getSelectedCharacter()).toBe('rony');expect(p.getSelectedSkin('rony')).toBe('normal');
  expect(p.getBallFinish()).toBe('clear');expect(p.getSummary().completed).toBe(0);
  for(let w=1;w<=8;w++)for(let l=1;l<=4;l++){
    expect(p.isLevelUnlocked(w,l)).toBe(w===1&&l===1);
    expect(p.getLevelMedals(w,l)).toEqual([]);
    for(let s=1;s<=10;s++)expect(p.isStageUnlocked(w,l,s)).toBe(w===1&&l===1&&s===1);
  }
  const legacy=readProgressBackup(p.exportBackup());delete legacy.admin;
  values.set('monkey-ball-progress-v1',JSON.stringify(legacy));
  expect(new ProgressionManager().isAdmin()).toBe(false);
});
it('round trips a literal admin boolean through import, storage and export',()=>{
  storage();const p=new ProgressionManager();
  for(const admin of [true,false]){
    const backup=JSON.parse(p.exportBackup());backup.progress.admin=admin;
    p.importBackup(JSON.stringify(backup));
    expect(p.isAdmin()).toBe(admin);expect(new ProgressionManager().isAdmin()).toBe(admin);
    expect(readProgressBackup(p.exportBackup()).admin).toBe(admin);
  }
});
it('rejects truthy strings or numbers rather than enabling development tools',()=>{
  storage();const p=new ProgressionManager(),base=readProgressBackup(p.exportBackup());
  for(const admin of ['true','false',1,0,null,{}])expect(()=>validateProgress({...base,admin})).toThrow();
  expect(p.isAdmin()).toBe(false);
});
it('resets progress, rewards, admin and collected-id caches while keeping unrelated settings',()=>{
  const values=storage(),p=new ProgressionManager();
  const file=JSON.parse(p.exportBackup());file.progress.admin=true;p.importBackup(JSON.stringify(file));
  p.recordCollectedItem(1,1,1,'collected');p.completeStage(1,1,1,12,8);
  p.recordLevelCompletion(1,1,100,100,'rony',{fullRun:true,deaths:0});
  values.set('mega-ramp-fps-limit','30');p.resetProgress();
  expect(p.isAdmin()).toBe(false);expect(p.isStageUnlocked(1,1,2)).toBe(false);
  expect(p.getSummary().completed).toBe(0);expect(p.getLevelMedals(1,1)).toEqual([]);
  expect(p.getMedalCount('gold')).toBe(0);expect(p.getBallFinish()).toBe('clear');
  expect(readProgressBackup(p.exportBackup()).worlds['1']['1']['1'].collectedIds).toBeUndefined();
  p.recordCollectedItem(1,1,1,'collected');
  expect(readProgressBackup(p.exportBackup()).worlds['1']['1']['1'].collectedIds).toEqual(['collected']);
  expect(values.get('mega-ramp-fps-limit')).toBe('30');
  expect(new ProgressionManager().isAdmin()).toBe(false);
});
it('keeps the active save intact when persisting a reset fails',()=>{
  storage();const p=new ProgressionManager();p.completeStage(1,1,1,12,8);
  const before=readProgressBackup(p.exportBackup());
  vi.stubGlobal('localStorage',{setItem:()=>{throw Error('Storage full');}});
  expect(()=>p.resetProgress()).toThrow('Storage full');
  expect(readProgressBackup(p.exportBackup())).toEqual(before);
});
