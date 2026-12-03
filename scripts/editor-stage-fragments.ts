import type {Plugin} from 'vite';
import {readFile} from 'node:fs/promises';

/** Templates reuse one published stage, never the source level's ten-stage bundle. */
export function editorStageFragments():Plugin {
 return {name:'editor-stage-fragments',enforce:'pre',async load(id){
  const match=/[/\\]editor-saved[/\\]world-(\d{2})-(\d{2})\.json\?stage=([1-8])_([1-4])_(10|[1-9])$/.exec(id);
  if(!match)return;
  const [,world,level,w,l,s]=match;
  if(Number(world)!==Number(w)||Number(level)!==Number(l))throw Error('Plantilla de otro nivel');
  const file=id.slice(0,id.indexOf('?'));this.addWatchFile(file);
  const key=`${w}_${l}_${s}`,data=JSON.parse(await readFile(file,'utf8'))[key];
  if(!data)throw Error(`Falta la plantilla publicada ${key}`);
  // Let Vite's normal JSON transform process this smaller document.
  return JSON.stringify(data);
 }};
}
