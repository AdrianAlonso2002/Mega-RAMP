import {EventEmitter} from 'node:events';
import {join} from 'node:path';
import {describe,it,expect,vi} from 'vitest';
import {LevelLoader} from '../src/levels/LevelLoader';
import corrections from '../src/levels/CollectibleCorrections.json';
const files=vi.hoisted(()=>new Map<string,string>());
const locks=vi.hoisted(()=>({metadata:false}));
vi.mock('node:fs/promises',()=>({mkdir:async()=>{},rm:async(p:string)=>{files.delete(p);},readFile:async(p:string)=>{if(!files.has(p))throw Object.assign(Error(p),{code:'ENOENT'});return files.get(p)!;},writeFile:async(p:string,s:string)=>{files.set(p,s);},rename:async(a:string,b:string)=>{if(locks.metadata&&b.endsWith('StageBudgets.json'))throw Object.assign(Error('locked'),{code:'EPERM'});files.set(b,files.get(a)!);files.delete(a);}}));
import {editorStageSync} from '../scripts/editor-stage-sync';
import {editorStageFileName,serializeEditorStages} from '../scripts/editor-stage-data.mjs';
import type {LevelData} from '../src/levels/LevelTypes';
function client(root:string){
 let handler:(req:any,res:any)=>void=()=>{};const plugin=editorStageSync();
 (plugin.configureServer as (s:unknown)=>void)({config:{root},middlewares:{use:(_p:string,fn:typeof handler)=>{handler=fn;}}});
 return (stages:LevelData[])=>new Promise<{status:number;body:any}>(resolve=>{
  const req=Object.assign(new EventEmitter(),{method:'POST',headers:{host:'localhost:5173',origin:'http://localhost:5173','content-type':'application/json'},socket:{remoteAddress:'127.0.0.1'}});
  const res={headersSent:false,status:0,writeHead(status:number){this.status=status;this.headersSent=true;return this;},end(text:string){resolve({status:this.status,body:JSON.parse(text)});}};
  handler(req,res);req.emit('data',JSON.stringify({stages}));req.emit('end');
 });
}
describe('project sync collectible migration',()=>{
 it('reports a metadata lock as retryable and completes the same queued save after unlocking',async()=>{
  const data=await new LevelLoader().loadStage(8,4,10),root='locked-project',metadata=join(root,'src/levels/StageBudgets.json');
  files.clear();files.set(metadata,'{}');const sync=client(root);locks.metadata=true;vi.useFakeTimers();
  try{
   const pending=sync([data]);await vi.runAllTimersAsync();
   expect(await pending).toMatchObject({status:503,body:{retryable:true}});
   expect(files.get(metadata)).toBe('{}');expect([...files.keys()].some(p=>p.endsWith('.tmp'))).toBe(false);
   locks.metadata=false;
   expect(await sync([data])).toMatchObject({status:200,body:{stages:1}});
   expect(JSON.parse(files.get(metadata)!)['8_4_10'].count).toBe(data.objects.filter(o=>o.type==='collectible').length);
  }finally{locks.metadata=false;vi.useRealTimers();}
 });
 it('writes only the edited level, keeps its other stages, and is stable after rounding',async()=>{
  files.clear();const root='level-project',data=await new LevelLoader().loadStage(7,1,1),other=await new LevelLoader().loadStage(7,1,2);
  data.spawn.y=20.123456789;data.objects[0].rotation.x=-.123456789;
  const file=join(root,'src/levels/editor-saved',editorStageFileName(7,1)),neighbour=join(root,'src/levels/editor-saved',editorStageFileName(7,2));
  files.set(file,serializeEditorStages({'7_1_2':other}));files.set(neighbour,'{"untouched":true}\n');files.set(join(root,'src/levels/StageBudgets.json'),'{}');
  const sync=client(root),first=await sync([data]);expect(first).toMatchObject({status:200,body:{stages:1,changed:1}});
  const saved=JSON.parse(files.get(file)!);expect(saved['7_1_1'].spawn.y).toBe(20.1235);expect(saved['7_1_1'].objects[0].rotation.x).toBe(-.1235);expect(saved['7_1_2']).toEqual(JSON.parse(serializeEditorStages({'7_1_2':other}))['7_1_2']);
  expect(files.get(neighbour)).toBe('{"untouched":true}\n');expect((await sync([data])).body.changed).toBe(0);
  expect([...files.keys()].some(p=>/world-07\.json$/.test(p))).toBe(false);
 });
 it('can read a legacy world while migrating but only writes the new level file',async()=>{
  files.clear();const root='legacy-project',data=await new LevelLoader().loadStage(1,1,1),legacy=join(root,'src/levels/editor-saved/world-01.json'),raw=JSON.stringify({'1_1_1':data});files.set(legacy,raw);files.set(join(root,'src/levels/StageBudgets.json'),'{}');
  expect((await client(root)([data])).status).toBe(200);expect(files.get(legacy)).toBe(raw);expect(files.has(join(root,'src/levels/editor-saved/world-01-01.json'))).toBe(true);
 });
 it('cannot overwrite corrected prize counts with an old open editor tab',async()=>{
  const official=await new LevelLoader().loadStage(4,3,3),old=structuredClone(official);delete old.properties!.collectibleAuditRevision;
  old.objects=old.objects.filter(o=>!corrections['4_3_3'].add.some(c=>c.id===o.id));old.objects[0].position.x+=.25;
  const root='test-project';files.clear();
  for(let w=1;w<=8;w++)for(let l=1;l<=4;l++)files.set(join(root,`src/levels/editor-saved/world-${String(w).padStart(2,'0')}-${String(l).padStart(2,'0')}.json`),JSON.stringify(w===4&&l===3?{'4_3_3':official}:{}));
  const metadata=join(root,'src/levels/StageBudgets.json');files.set(metadata,JSON.stringify({'4_3_3':{name:old.name,count:9}}));
  let handler:(req:any,res:any)=>void=()=>{};
  const plugin=editorStageSync(),configure=plugin.configureServer as (server:unknown)=>void;
  configure({config:{root},middlewares:{use:(_path:string,callback:typeof handler)=>{handler=callback;}}});
  const req=Object.assign(new EventEmitter(),{method:'POST',headers:{host:'localhost:5173',origin:'http://localhost:5173','content-type':'application/json'},socket:{remoteAddress:'127.0.0.1'}});
  let status=0;
  await new Promise<void>(resolve=>{
   const res={headersSent:false,writeHead(code:number){status=code;this.headersSent=true;return this;},end(){resolve();}};
   handler(req,res);req.emit('data',JSON.stringify({stages:[old]}));req.emit('end');
  });
  expect(status).toBe(200);const saved=JSON.parse(files.get(join(root,'src/levels/editor-saved/world-04-03.json'))!)['4_3_3'];
  expect(saved.objects.filter((o:{type:string})=>o.type==='collectible')).toHaveLength(10);
  expect(saved.properties.collectibleAuditRevision).toBe(1);expect(saved.objects[0].position.x).toBe(old.objects[0].position.x);
  expect(JSON.parse(files.get(metadata)!)['4_3_3'].count).toBe(10);
 });
});
