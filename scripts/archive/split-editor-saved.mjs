import {readFileSync,writeFileSync,existsSync,renameSync,unlinkSync,mkdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {editorStageFileName,serializeEditorStages} from '../editor-stage-data.mjs';

const folder='src/levels/editor-saved',originals=new Map(),outputs=new Map();
for(let world=1;world<=8;world++){
 const legacy=`${folder}/world-${String(world).padStart(2,'0')}.json`;
 const raw=existsSync(legacy)?readFileSync(legacy,'utf8'):undefined;
 if(raw!==undefined)originals.set(legacy,raw);
 const stages=raw?JSON.parse(raw):{};
 for(const [key,data] of Object.entries(stages))if(key!==`${world}_${data.level}_${data.stage}`||data.world!==world)throw Error(`Clave inválida: ${key}`);
 for(let level=1;level<=4;level++){
  const file=`${folder}/${editorStageFileName(world,level)}`,selected=Object.fromEntries(Object.entries(stages).filter(([key])=>key.startsWith(`${world}_${level}_`)));
  // A running updated editor may have already written this level: retain its latest publication.
  if(existsSync(file))Object.assign(selected,JSON.parse(readFileSync(file,'utf8')));
  for(const [key,data] of Object.entries(selected))if(key!==`${world}_${level}_${data.stage}`||data.world!==world||data.level!==level)throw Error(`Nivel mezclado: ${file}`);
  outputs.set(file,serializeEditorStages(selected));
 }
}
if(originals.size){
 mkdirSync('reports',{recursive:true});
 const backup='reports/editor-saved-before-level-split.json.gz';
 if(!existsSync(backup))writeFileSync(backup,gzipSync(JSON.stringify(Object.fromEntries(originals))));
}
for(const [file,text]of outputs)if(!existsSync(file)||readFileSync(file,'utf8')!==text){writeFileSync(file+'.tmp',text);renameSync(file+'.tmp',file);}
// Verify every output and leave legacy files intact if an active writer changed them.
for(const [file,text]of outputs)if(readFileSync(file,'utf8')!==text)throw Error(`Archivo modificado durante la migración: ${file}`);
for(const [file,text]of originals)if(readFileSync(file,'utf8')!==text)throw Error(`Repite la migración: cambió ${file}`);
for(const file of originals.keys())unlinkSync(file);
const beforeBytes=[...originals.values()].reduce((s,t)=>s+Buffer.byteLength(t),0),afterBytes=[...outputs.values()].reduce((s,t)=>s+Buffer.byteLength(t),0);
console.log(JSON.stringify({files:outputs.size,stages:[...outputs.values()].reduce((s,t)=>s+Object.keys(JSON.parse(t)).length,0),beforeBytes,afterBytes,reduction:beforeBytes?`${((1-afterBytes/beforeBytes)*100).toFixed(1)}%`:'already split'}));
