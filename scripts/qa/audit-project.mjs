// Read-only inventory of project assets/imports. This does not rewrite gameplay or art.
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import ts from 'typescript';
import sharp from 'sharp';
import {init,parse} from 'es-module-lexer';
const root=process.cwd(),rel=p=>path.relative(root,p).replaceAll('\\','/');
async function walk(dir){const out=[];for(const entry of await fs.readdir(dir,{withFileTypes:true})){const p=path.join(dir,entry.name);if(entry.isDirectory())out.push(...await walk(p));else out.push(p);}return out;}
const folders={};
for(const name of ['src','public','art','scripts','tests','reports']){
 const list=await walk(path.join(root,name));const entries=await Promise.all(list.map(async p=>({path:rel(p),bytes:(await fs.stat(p)).size})));
 folders[name]={files:entries.length,bytes:entries.reduce((n,f)=>n+f.bytes,0),largest:entries.sort((a,b)=>b.bytes-a.bytes).slice(0,12)};
}
const assets=await walk(path.join(root,'public')),hashes=new Map(),imageSizes=[];
for(const file of assets){const input=await fs.readFile(file),hash=createHash('sha256').update(input).digest('hex');if(!hashes.has(hash))hashes.set(hash,[]);hashes.get(hash).push({path:rel(file),bytes:input.length});
 if(/\.(png|jpe?g|webp)$/i.test(file)){const m=await sharp(input).metadata();imageSizes.push({path:rel(file),bytes:input.length,width:m.width,height:m.height,rgbaBytes:m.width*m.height*4});}}
const sources=(await walk(path.join(root,'src'))).filter(f=>/\.(ts|css|json)$/.test(f)),edges=new Map(),sourceLines=[];
const sourceSet=new Set(sources);
function resolveImport(from,spec){if(!spec.startsWith('.'))return null;const base=path.resolve(path.dirname(from),spec.split('?')[0]);return [base,base+'.ts',base+'.css',base+'.json',path.join(base,'index.ts')].find(p=>sourceSet.has(p))??null;}
for(const file of sources){if(!file.endsWith('.ts'))continue;const text=await fs.readFile(file,'utf8'),node=ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true),deps=[];
 sourceLines.push({path:rel(file),lines:text.split('\n').length});
 function visit(n){if((ts.isImportDeclaration(n)||ts.isExportDeclaration(n))&&n.moduleSpecifier&&ts.isStringLiteral(n.moduleSpecifier)){const target=resolveImport(file,n.moduleSpecifier.text);if(target)deps.push(target);}
  if(ts.isCallExpression(n)&&n.expression.kind===ts.SyntaxKind.ImportKeyword&&ts.isStringLiteral(n.arguments[0])){const target=resolveImport(file,n.arguments[0].text);if(target)deps.push(target);}ts.forEachChild(n,visit);}
 visit(node);edges.set(file,deps);
}
function reachable(start){const seen=new Set(),pending=[...start];while(pending.length){const file=pending.pop();if(seen.has(file))continue;seen.add(file);pending.push(...(edges.get(file)??[]));}return seen;}
const runtime=reachable([path.join(root,'src/main.ts')]);
const runtimeCandidates=sources.filter(f=>f.endsWith('.ts')&&!f.endsWith('.d.ts')&&!runtime.has(f)).map(rel);
const saved=[];for(const file of sources.filter(p=>/editor-saved.*\.json$/.test(p))){const data=JSON.parse(await fs.readFile(file,'utf8'));saved.push({path:rel(file),stages:Object.keys(data).length});}
const music=JSON.parse(await fs.readFile('src/config/music.json','utf8')),times=JSON.parse(await fs.readFile('src/levels/StageTimeLimits.json','utf8'));
const bundles=[];let initialJavaScript=null;
try{
 const dist=path.join(root,'dist/assets'),files=await walk(dist),graph=new Map();await init;
 for(const file of files)if(/\.(js|css)$/.test(file)){
  const data=await fs.readFile(file);bundles.push({path:rel(file),bytes:data.length,gzipBytes:gzipSync(data).length});
  if(file.endsWith('.js')){const [imports]=parse(data.toString());graph.set(file,imports.filter(i=>i.d===-1&&i.n?.startsWith('./')).map(i=>path.resolve(path.dirname(file),i.n)));}
 }
 const entry=files.find(f=>/^index-.*\.js$/.test(path.basename(f)));
 if(entry){const seen=new Set(),pending=[entry];while(pending.length){const file=pending.pop();if(seen.has(file))continue;seen.add(file);pending.push(...(graph.get(file)??[]));}
  const selected=bundles.filter(b=>seen.has(path.join(root,b.path)));initialJavaScript={modules:[...seen].map(rel),bytes:selected.reduce((n,b)=>n+b.bytes,0),gzipBytes:selected.reduce((n,b)=>n+b.gzipBytes,0)};}
}catch(error){if(error.code!=='ENOENT')throw error;}
const report={generatedAt:new Date().toISOString(),folders,publicGroups:Object.fromEntries(['audio','assets/maps','assets/characters','assets/minigames'].map(prefix=>[prefix,{files:assets.filter(p=>rel(p).startsWith('public/'+prefix+'/')).length,bytes:0}])),duplicatePublicAssets:[...hashes.values()].filter(g=>g.length>1),images:imageSizes.sort((a,b)=>b.rgbaBytes-a.rgbaBytes),largestSourceModules:sourceLines.sort((a,b)=>b.lines-a.lines).slice(0,12),runtimeUnreachableCandidates:runtimeCandidates,importAnalysisNote:'Candidates only: type imports are included; dev HTML injection and test/tool entry points are not rooted at main.ts. Do not delete based on this list.',editorSaved:{levels:saved.length,stages:saved.reduce((n,x)=>n+x.stages,0)},music:{levels:Object.keys(music.levels).length,assignedLevels:Object.values(music.levels).filter(Boolean).length,minigames:music.minigames},timings:{stages:Object.keys(times).length,minimum:Math.min(...Object.values(times).map(t=>t.seconds)),maximum:Math.max(...Object.values(times).map(t=>t.seconds))},initialJavaScript,bundles:bundles.sort((a,b)=>b.bytes-a.bytes).slice(0,12)};
// Compute subgroup sizes from disk.
for(const [prefix,value]of Object.entries(report.publicGroups)){value.bytes=0;for(const file of assets.filter(p=>rel(p).startsWith('public/'+prefix+'/')))value.bytes+=(await fs.stat(file)).size;}
await fs.mkdir('reports/qa',{recursive:true});await fs.writeFile('reports/qa/project-audit-inventory.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({folders:Object.fromEntries(Object.entries(folders).map(([k,v])=>[k,{files:v.files,MiB:Number((v.bytes/1048576).toFixed(2))}])),publicGroups:report.publicGroups,duplicateGroups:report.duplicatePublicAssets.length,runtimeCandidates,editorSaved:report.editorSaved,music:report.music,timings:report.timings,bundles:report.bundles.slice(0,4)},null,2));
