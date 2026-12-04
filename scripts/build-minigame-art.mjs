import sharp from 'sharp';
import {writeBodyAnchors} from './lib/minigame-body-anchors.mjs';
import {readFile,mkdir,writeFile,stat} from 'node:fs/promises';
import {resolve} from 'node:path';
const root=resolve(import.meta.dirname,'..'),sources=resolve(root,'public/assets/characters'),output=resolve(root,'public/assets/minigames');
const crops=JSON.parse(await readFile(resolve(root,'src/player/CharacterSkinCrops.json'),'utf8'));
const normal={rony:[.34,.255,.32],adri:[.33,.225,.34],misi:[.345,.18,.31],pao:[.33,.22,.34]};
const states=['normal','move1','move2','scary1','scary2','happy','sleep'];
const characters=['rony','adri','misi','pao'];
const bases=['rony','adri','misi','pao',...Object.keys(crops)];
await mkdir(output,{recursive:true});let bytes=0;
for(const base of bases){
 const crop=normal[base]??crops[base]?.avatar;if(!crop)continue;
 const cells=[];
 for(let i=0;i<states.length;i++){
  const file=resolve(sources,`${base}_${states[i]}.${states[i]==='sleep'?'webp':'png'}`),meta=await sharp(file).metadata();
  const size=Math.round(crop[2]*meta.width),left=Math.round(crop[0]*meta.width),top=Math.round(crop[1]*meta.height);
  const image=await sharp(file).extract({left,top,width:Math.min(size,meta.width-left),height:Math.min(size,meta.height-top)}).resize(128,128).png().toBuffer();cells.push({input:image,left:i*128,top:0});
 }
 const file=resolve(output,`faces-${base}.webp`);await sharp({create:{width:896,height:128,channels:4,background:'#0000'}}).composite(cells).webp({quality:88,alphaQuality:100}).toFile(file);bytes+=(await stat(file)).size;
}
const bodies=[];
for(let row=0;row<characters.length;row++){
 const frames=[];let minX=256,minY=256,maxX=0,maxY=0;
 for(const state of states){
  const file=resolve(sources,`${characters[row]}_${state}.${state==='sleep'?'webp':'png'}`),raw=await sharp(file).ensureAlpha().resize(256,256,{fit:'fill'}).raw().toBuffer();frames.push(raw);
  for(let y=0;y<256;y++)for(let x=0;x<256;x++)if(raw[(y*256+x)*4+3]>16){minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);}
 }
 for(let col=0;col<states.length;col++){
  const frame=await sharp(frames[col],{raw:{width:256,height:256,channels:4}}).extract({left:minX,top:minY,width:maxX-minX+1,height:maxY-minY+1}).resize(128,176,{fit:'contain',background:'#0000'}).png().toBuffer();bodies.push({input:frame,left:col*128,top:row*176});
 }
}
const bodyFile=resolve(output,'bodies.webp');await sharp({create:{width:896,height:704,channels:4,background:'#0000'}}).composite(bodies).webp({quality:88,alphaQuality:100}).toFile(bodyFile);bytes+=(await stat(bodyFile)).size;
await writeBodyAnchors(bodyFile,resolve(root,'src/config/minigameBodyAnchors.json'));
await writeFile(resolve(root,'reports/qa/minigame-art.json'),JSON.stringify({states,faceAtlases:bases.length,bytes},null,2)+'\n');console.log(`Minigame atlases: ${Math.round(bytes/1024)} KiB`);
