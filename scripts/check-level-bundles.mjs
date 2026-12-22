import {init,parse} from 'es-module-lexer';
import {mkdirSync,readdirSync,readFileSync,statSync,writeFileSync} from 'node:fs';
import {join,posix} from 'node:path';
await init;
const folder='dist/assets',files=readdirSync(folder).filter(n=>n.endsWith('.js')),graph=new Map();
for(const file of files){
 const [imports]=parse(readFileSync(join(folder,file),'utf8'));
 graph.set(file,imports.filter(i=>i.d===-1&&i.n?.startsWith('./')).map(i=>posix.basename(i.n)));
}
// Small shared helpers may be eager; complete model factories and stage data may not.
const entry=files.find(file=>file.startsWith('index-'));
if(!entry)throw Error('Falta la entrada compilada: ejecuta npm run build');
const initial=new Set();
function visitInitial(file){if(initial.has(file))return;initial.add(file);for(const dependency of graph.get(file)??[])visitInitial(dependency);}
visitInitial(entry);
const eagerGameplay=[...initial].filter(file=>/^(stages-|world-\d|LevelBuilder-|editor-|physics-)/.test(file));
if(eagerGameplay.length)throw Error(`El arranque importa contenido diferido: ${eagerGameplay.join(', ')}`);
console.log(`Arranque separado: ${initial.size} módulos iniciales, sin modelos completos, etapas, editor ni Rapier.`);
const levels=[];
for(let world=1;world<=8;world++)for(let level=1;level<=4;level++){
 const prefix=`stages-${String(world).padStart(2,'0')}-${String(level).padStart(2,'0')}-`,file=files.find(f=>f.startsWith(prefix));
 if(!file)throw Error(`Falta ${prefix}: ejecuta npm run build`);
 const visited=new Set(),walk=f=>{if(visited.has(f))return;visited.add(f);for(const n of graph.get(f)??[])walk(n);};walk(file);
 const otherLevelChunks=[...visited].filter(f=>f.startsWith('stages-')&&f!==file);
 if(otherLevelChunks.length)throw Error(`${file} descarga otros niveles: ${otherLevelChunks.join(', ')}`);
 levels.push({world,level,file,bytes:statSync(join(folder,file)).size,otherLevelChunks});
}
mkdirSync('reports',{recursive:true});
writeFileSync('reports/editor-saved-bundle-split.json',JSON.stringify({verifiedLevels:levels.length,levels},null,2)+'\n');
console.log(JSON.stringify({verifiedLevels:levels.length,largestLevelBytes:Math.max(...levels.map(l=>l.bytes)),japan:levels.filter(l=>l.world===7).map(({level,bytes})=>({level,bytes}))}));
