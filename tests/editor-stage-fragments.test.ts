import {it,expect,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {editorStageFragments} from '../scripts/editor-stage-fragments';
it.each([[4,4,4],[5,2,5],[4,3,1],[5,4,4]])('reuses only stage %s_%s_%s from the current published level',async(w,l,s)=>{
 const plugin=editorStageFragments(),hook=plugin.load!,handler=typeof hook==='function'?hook:hook.handler;
 const file=resolve(`src/levels/editor-saved/world-${String(w).padStart(2,'0')}-${String(l).padStart(2,'0')}.json`),watch=vi.fn();
 const result=await handler.call({addWatchFile:watch} as never,`${file}?stage=${w}_${l}_${s}`);
 expect(JSON.parse(result as string)).toEqual(JSON.parse(readFileSync(file,'utf8'))[`${w}_${l}_${s}`]);expect(watch).toHaveBeenCalledWith(file);
});
