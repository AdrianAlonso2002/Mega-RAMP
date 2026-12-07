import {afterEach,beforeEach,expect,it,vi} from 'vitest';
const state=vi.hoisted(()=>({files:new Map<string,string>(),failures:0,code:'EPERM',renames:0}));
vi.mock('node:fs/promises',()=>({
 writeFile:vi.fn(async(path:string,data:string)=>{state.files.set(path,data);}),
 rename:vi.fn(async(from:string,to:string)=>{
  state.renames++;
  if(state.failures-->0)throw Object.assign(Error('locked'),{code:state.code});
  state.files.set(to,state.files.get(from)!);state.files.delete(from);
 }),
 rm:vi.fn(async(path:string)=>{state.files.delete(path);}),
}));
import {writeProjectFile} from '../scripts/project-file-write';
beforeEach(()=>{vi.useFakeTimers();state.files.clear();state.failures=0;state.renames=0;state.code='EPERM';});
afterEach(()=>vi.useRealTimers());

it.each(['EPERM','EACCES','EBUSY'])('recovers from temporary %s locks without deleting the original JSON',async(code)=>{
 state.files.set('StageBudgets.json','old');state.failures=3;state.code=code;
 const pending=writeProjectFile('StageBudgets.json','new');
 await vi.advanceTimersByTimeAsync(1);
 expect(state.files.get('StageBudgets.json')).toBe('old');
 await vi.runAllTimersAsync();await pending;
 expect([...state.files]).toEqual([['StageBudgets.json','new']]);
 expect(state.renames).toBe(4);
});
it('preserves the previous file and cleans its temporary file after an enduring lock',async()=>{
 state.files.set('StageBudgets.json','old');state.failures=100;
 const result=expect(writeProjectFile('StageBudgets.json','new')).rejects.toMatchObject({code:'EPERM'});
 await vi.runAllTimersAsync();await result;
 expect([...state.files]).toEqual([['StageBudgets.json','old']]);
 expect(state.renames).toBe(7);
});
it('uses independent temporary files across concurrent writes',async()=>{
 await Promise.all([writeProjectFile('StageBudgets.json','first'),writeProjectFile('StageBudgets.json','second')]);
 const {writeFile}=await import('node:fs/promises');
 const paths=vi.mocked(writeFile).mock.calls.slice(-2).map(call=>call[0]);
 expect(new Set(paths).size).toBe(2);
 expect([...state.files.keys()]).toEqual(['StageBudgets.json']);
});
it('does not retry unrelated disk failures',async()=>{
 state.files.set('StageBudgets.json','old');state.failures=1;state.code='ENOSPC';
 await expect(writeProjectFile('StageBudgets.json','new')).rejects.toMatchObject({code:'ENOSPC'});
 expect(state.renames).toBe(1);expect([...state.files]).toEqual([['StageBudgets.json','old']]);
});
