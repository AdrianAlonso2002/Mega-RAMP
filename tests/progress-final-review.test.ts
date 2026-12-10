import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {ProgressionManager} from '../src/progression/ProgressionManager';
import {readProgressBackup} from '../src/progression/ProgressBackup';
import {MINIGAME_CONFIG} from '../src/features/minigames/MinigameData';
let memory:Map<string,string>;
beforeEach(()=>{memory=new Map();vi.stubGlobal('localStorage',{getItem:(key:string)=>memory.get(key)??null,setItem:(key:string,value:string)=>memory.set(key,value)});});
afterEach(()=>vi.unstubAllGlobals());

it('round trips a completed adventure and minigame rewards through export, reset, import and reload',()=>{
  let p=new ProgressionManager();
  for(let w=1;w<=8;w++)for(let l=1;l<=4;l++){
    for(let s=1;s<=10;s++)p.completeStage(w,l,s,10,p.getStageMaxCollectibles(w,l,s));
    p.recordLevelCompletion(w,l,100,100,'adri',{fullRun:true,deaths:0});
  }
  for(const difficulty of ['easy','medium','hard'] as const){p.beginMinigame('sota',difficulty);p.recordMinigame({game:'sota',difficulty,won:true,duration:20,score:40});}
  for(const [game,score] of [['bombas',MINIGAME_CONFIG.bombasRewardScore],['buscados',MINIGAME_CONFIG.buscadosRewardScore]] as const){p.beginMinigame(game,'easy');p.recordMinigame({game,difficulty:'easy',won:false,duration:50,score});}
  p.setSelectedCharacter('adri');p.setSelectedSkin('adri','ssj');p.setBallFinish('red');
  const saved=readProgressBackup(p.exportBackup()),summary=p.getFinalSummary(),file=p.exportBackup();
  p.resetProgress();expect(p.getSummary().completed).toBe(0);expect(p.isBallUnlocked('red')).toBe(false);
  p.importBackup(file);p=new ProgressionManager();
  expect(readProgressBackup(p.exportBackup())).toEqual(saved);expect(p.getFinalSummary()).toEqual(summary);
  expect(p.getFinalSummary()).toMatchObject({stages:320,completedLevels:32,collectibles:3200});
  expect(p.getSelectedSkin('adri')).toBe('ssj');expect(p.getBallFinish()).toBe('red');expect(p.isMinigameDifficultyUnlocked('impossible')).toBe(true);
  expect(p.recordLevelCompletion(8,4,110,40,'adri',{fullRun:true,deaths:2})).toEqual({medals:[],balls:[]});
});
it('keeps damaged reveal metadata from breaking the world map',()=>{
  const p=new ProgressionManager();
  for(const value of ['null','{}','42','["w1",null]','["w99"]','broken']){
    memory.set('mega-ramp-seen-nodes',value);expect(p.getSeenNodes()).toEqual(['w1','w1-l1']);
  }
  memory.set('mega-ramp-seen-nodes','["w1","w1","w2-l3"]');expect(p.getSeenNodes()).toEqual(['w1','w2-l3']);
});
it('does not carry reveal history from a different imported save',()=>{
  const p=new ProgressionManager(),fresh=p.exportBackup();p.completeLevel(1,1);p.markNodeSeen('w1-l2');
  p.importBackup(fresh);expect(p.getSeenNodes()).toEqual(['w1','w1-l1']);expect(new ProgressionManager().isLevelUnlocked(1,2)).toBe(false);
});
