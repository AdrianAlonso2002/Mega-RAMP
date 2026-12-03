import {it,expect} from 'vitest';
import {readdirSync,readFileSync} from 'node:fs';
import {editorStageFileName,serializeEditorStages} from '../scripts/editor-stage-data.mjs';
it('rounds floating values consistently while preserving identities, strings and integer timestamps',()=>{
 const text=serializeEditorStages({b:{lastModified:1795194690547,id:'point-0.123456789',position:{x:1.123456789,y:-2.123456789,z:1e-14},points:[{x:3.3333333333}]} ,a:{enabled:true}});
 expect(Object.keys(JSON.parse(text))).toEqual(['a','b']);expect(JSON.parse(text).b).toEqual({lastModified:1795194690547,id:'point-0.123456789',position:{x:1.1235,y:-2.1235,z:0},points:[{x:3.3333}]});expect(serializeEditorStages(JSON.parse(text))).toBe(text);
 expect(()=>serializeEditorStages({bad:Infinity})).toThrow();expect(()=>editorStageFileName(7,5)).toThrow();
});
it('keeps the 32 published files separated by level and their matching static imports',()=>{
 const files=readdirSync('src/levels/editor-saved');expect(files.filter(f=>/^world-\d{2}-\d{2}\.json$/.test(f))).toHaveLength(32);expect(files.some(f=>/^world-\d{2}\.json$/.test(f))).toBe(false);
 for(let world=1;world<=8;world++)for(let level=1;level<=4;level++){
  const file=editorStageFileName(world,level),raw=readFileSync('src/levels/editor-saved/'+file,'utf8'),data=JSON.parse(raw);
  expect(raw).toBe(serializeEditorStages(data));expect(Object.keys(data).length).toBeLessThanOrEqual(10);
  for(const [key,stage]of Object.entries(data) as [string,{world:number;level:number;stage:number}][]){expect(stage.world).toBe(world);expect(stage.level).toBe(level);expect(key).toBe(`${world}_${level}_${stage.stage}`);}
  const source=readFileSync(`src/levels/world-${String(world).padStart(2,'0')}/level-${String(level).padStart(2,'0')}-stages.ts`,'utf8');expect(source).toContain(`../editor-saved/${file}`);
 }
});
