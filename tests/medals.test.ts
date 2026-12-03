import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {ProgressionManager} from '../src/progression/ProgressionManager';
import {MEDALS,medalTarget} from '../src/features/rewards/Medals';
import {GameState} from '../src/game/GameState';
import {readProgressBackup} from '../src/progression/ProgressBackup';

beforeEach(()=>{const memory=new Map<string,string>();vi.stubGlobal('localStorage',{getItem:(key:string)=>memory.get(key)??null,setItem:(key:string,value:string)=>memory.set(key,value)});});
afterEach(()=>vi.unstubAllGlobals());
describe('Independent, persistent level medals',()=>{
 it('announces only additional medals after replaying or reloading, and never repeats ball unlocks',()=>{
  let progress=new ProgressionManager();
  expect(progress.recordLevelCompletion(1,1,9999,20,'rony',{fullRun:true,deaths:1})).toEqual({medals:['bronze'],balls:[]});
  progress=new ProgressionManager();
  expect(progress.recordLevelCompletion(1,1,9999,20,'rony',{fullRun:true,deaths:1})).toEqual({medals:[],balls:[]});
  expect(progress.recordLevelCompletion(1,1,9999,100,'rony',{fullRun:true,deaths:1}).medals).toEqual(['silver']);
  for(let i=0;i<10;i++)progress.recordLevelCompletion(Math.floor(i/4)+1,i%4+1,20,100,'rony',{fullRun:true,deaths:0});
  progress=new ProgressionManager();
  expect(progress.recordLevelCompletion(3,2,20,100,'rony',{fullRun:true,deaths:0})).toEqual({medals:[],balls:[]});
 });
 it('awards four together, then never repeats or replaces them with a worse run',()=>{
  const progress=new ProgressionManager();
  expect(progress.recordLevelCompletion(1,1,medalTarget(1,1),100,'rony',{fullRun:true,deaths:0}).medals).toEqual(MEDALS);
  expect(progress.recordLevelCompletion(1,1,500,20,'rony',{fullRun:true,deaths:2}).medals).toEqual([]);
  expect(new ProgressionManager().getLevelMedals(1,1)).toEqual(MEDALS);
  expect(progress.getLevelRecord(1,1).totalCollectibles).toBe(100);
 });
 it('does not grant medals for a partial editor run and does not infer gold from extra lives',()=>{
  const progress=new ProgressionManager(),state=new GameState();state.resetLevelRun();state.loseLife();for(let i=0;i<40;i++)state.addCollectible();
  expect(state.lives).toBeGreaterThan(5);
  expect(progress.recordLevelCompletion(1,1,30,100,'adri',{fullRun:false,deaths:0}).medals).toEqual([]);
  expect(progress.getLevelMedals(1,1)).toEqual([]);
  expect(progress.recordLevelCompletion(1,1,30,100,'adri',{fullRun:true,deaths:state.levelRunDeaths}).medals).toEqual(['bronze','silver','platinum']);
 });
 it('unlocks each finish after ten distinct medals, saves it and validates it in backups',()=>{
  const progress=new ProgressionManager();progress.setBallFinish('gold');expect(progress.getBallFinish()).toBe('clear');
  let last;for(let i=0;i<10;i++)last=progress.recordLevelCompletion(Math.floor(i/4)+1,i%4+1,20,100,'pao',{fullRun:true,deaths:0});
  expect(last?.balls).toEqual(MEDALS);progress.setBallFinish('platinum');
  expect(new ProgressionManager().getBallFinish()).toBe('platinum');
  expect(readProgressBackup(progress.exportBackup()).ballFinish).toBe('platinum');
  expect(()=>readProgressBackup(JSON.stringify({selectedCharacter:'rony',worlds:{},ballFinish:'bad'}))).toThrow();
 });
 it('retains legacy completion and 100-item medals but cannot invent historical death-free or timed medals',()=>{
  localStorage.setItem('monkey-ball-progress-v1',JSON.stringify({selectedCharacter:'rony',worlds:{},levelRecords:{'1-1':{completed:true,bestTime:10,totalCollectibles:100,completedCharacters:['rony'],clearCount:1}}}));
  expect(new ProgressionManager().getLevelMedals(1,1)).toEqual(['bronze','silver']);
 });
});
