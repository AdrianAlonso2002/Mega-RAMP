// Offline art import. Usage: node reports/qa/import-adri-ssj.mjs <generated-images-folder>
import sharp from 'sharp';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
const folder=process.argv[2];if(!folder)throw Error('Provide the folder containing the generated images.');
const images={normal:'8d37d0dc-90b2-4d6d-bb0d-67d3872cb460',move1:'fbcbb40a-a28b-436f-8e9a-9876071b5e39',move2:'11abab2a-364e-4f6e-a0d9-a14304ed1e4a',scary1:'6f7dd0b1-d941-48e8-9683-599aaba91053',scary2:'f1bc9015-6d50-4b2c-8fee-73d175e75c93',happy:'780b2027-646d-4adb-96a8-0f4a565a0573',sleep:'38854a26-0cd1-4a42-926e-44ac063c49cc'};
const size=1024,report=[],preview=[];
let referenceHead,normalFrame;
async function headBounds(png){
 const {data}=await sharp(png).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 let left=size,right=0,top=size,neck=0;
 for(let y=0;y<650;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4,r=data[i],g=data[i+1],b=data[i+2];if(data[i+3]<64)continue;
  if(y<520){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);}
  if(y>400&&x>480&&x<544&&r>110&&g>70&&b>50&&r>g*1.12&&g>b*1.1&&b/r>.42&&b/r<.85)neck=Math.max(neck,y);
 }
 return {left,right,top,neck,width:right-left+1,center:(left+right)/2};
}
for(const [state,id]of Object.entries(images)){
 const input=resolve(folder,`exec-${id}.png`),{data,info}=await sharp(input).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 let left=info.width,top=info.height,right=0,bottom=0;
 for(let y=0;y<info.height;y++)for(let x=0;x<info.width;x++)if(data[(y*info.width+x)*4+3]>32){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
 // Preserve soft alpha edges outside the opaque bounds; uniform feet and head margins.
 left=Math.max(0,left-3);top=Math.max(0,top-3);right=Math.min(info.width-1,right+3);bottom=Math.min(info.height-1,bottom+3);
 const height=900,width=Math.round((right-left+1)*height/(bottom-top+1));
 const trimmed=await sharp(input).extract({left,top,width:right-left+1,height:bottom-top+1}).resize(width,height).png().toBuffer();
 let png=await sharp({create:{width:size,height:size,channels:4,background:'#0000'}}).composite([{input:trimmed,left:Math.round((size-width)/2),top:62}]).png({compressionLevel:9}).toBuffer();
 const head=await headBounds(png);
 if(!referenceHead){referenceHead=head;normalFrame=png;}
 else {
  // Offline registration by hair width and face/neck height, rather than total
  // sprite height (which changes when a boot is raised). No runtime processing.
  const sx=referenceHead.width/head.width,sy=(referenceHead.neck-referenceHead.top)/(head.neck-head.top);
  const w=Math.round(size*sx),h=Math.round(size*sy),margin=128;
  const transformed=await sharp(png).resize(w,h,{fit:"fill"}).png().toBuffer();
  const padded=await sharp({create:{width:1280,height:1280,channels:4,background:'#0000'}}).composite([{input:transformed,left:margin+Math.round(referenceHead.center-head.center*sx),top:margin+Math.round(referenceHead.top-head.top*sy)}]).png().toBuffer();
  png=await sharp(padded).extract({left:margin,top:margin,width:size,height:size}).png({compressionLevel:9}).toBuffer();
  if(state==='move1'||state==='move2'){
   // The walking frames use precisely the neutral head: curls, ears and eyes
   // cannot grow/shrink between steps. Keep their independently posed bodies.
   const headHeight=570;
   const headPixels=await sharp(normalFrame).ensureAlpha().raw().toBuffer();
   const bodyPixels=await sharp(png).ensureAlpha().raw().toBuffer();
   headPixels.copy(bodyPixels,0,0,size*headHeight*4);
   png=await sharp(bodyPixels,{raw:{width:size,height:size,channels:4}}).png({compressionLevel:9}).toBuffer();
  }
 }
 const source=state==='sleep'?`art/source/media/assets/sleep/adri_ssj_sleep.png`:`art/source/media/assets/characters/adri_ssj_${state}.png`;
 await mkdir(resolve(source,'..'),{recursive:true});await writeFile(source,png);
 const publicPath=`public/assets/characters/adri_ssj_${state}.${state==='sleep'?'webp':'png'}`;
 // Lossless sleep avoids a different outline/shade from the other frames.
 const output=state==='sleep'?await sharp(png).webp({lossless:true}).toBuffer():png;
 await writeFile(publicPath,output);report.push({state,width:size,height:size,bytes:output.length,headBefore:head,headAfter:await headBounds(png)});
 const i=report.length-1;preview.push({input:await sharp(png).resize(256,256).png().toBuffer(),left:i%4*256,top:Math.floor(i/4)*256});
}
const cropsFile='src/player/CharacterSkinCrops.json',crops=JSON.parse(await readFile(cropsFile,'utf8'));
crops.adri_ssj={avatar:[.345,.24,.31],eyes:[.37,.35,.26,.07]};
await writeFile(cropsFile,JSON.stringify(crops,null,2)+'\n');
const cells=[];let i=0;
for(const state of Object.keys(images)){
 const path=`public/assets/characters/adri_ssj_${state}.${state==='sleep'?'webp':'png'}`;
 const crop=crops.adri_ssj.avatar;
 cells.push({input:await sharp(path).extract({left:Math.round(crop[0]*size),top:Math.round(crop[1]*size),width:Math.round(crop[2]*size),height:Math.round(crop[2]*size)}).resize(128,128).png().toBuffer(),left:i++*128,top:0});
}
await sharp({create:{width:896,height:128,channels:4,background:'#0000'}}).composite(cells).webp({quality:90,alphaQuality:100}).toFile('public/assets/minigames/faces-adri_ssj.webp');
await sharp({create:{width:1024,height:512,channels:4,background:'#25384c'}}).composite(preview).png().toFile('reports/qa/adri-ssj-final-review.png');
const reference=report[0].headAfter;
for(const frame of report){
 if(Math.abs(frame.headAfter.width-reference.width)>1||Math.abs(frame.headAfter.top-reference.top)>1||Math.abs(frame.headAfter.neck-reference.neck)>2)
  throw Error(`Head registration failed for ${frame.state}`);
 const path=`public/assets/characters/adri_ssj_${frame.state}.${frame.state==='sleep'?'webp':'png'}`;
 const raw=await sharp(path).ensureAlpha().raw().toBuffer();
 for(let i=0;i<size;i++)if([i,(size-1)*size+i,i*size,i*size+size-1].some(p=>raw[p*4+3]>32))throw Error(`Sprite clipped: ${frame.state}`);
}
const baseHead=await sharp(normalFrame).extract({left:0,top:0,width:size,height:570}).raw().toBuffer();
for(const state of ['move1','move2']){
 const head=await sharp(`public/assets/characters/adri_ssj_${state}.png`).extract({left:0,top:0,width:size,height:570}).raw().toBuffer();
 if(!baseHead.equals(head))throw Error(`Walking head differs: ${state}`);
}
await writeFile('reports/qa/adri-ssj-art.json',JSON.stringify({frames:report,publicBytes:report.reduce((n,f)=>n+f.bytes,0),crop:crops.adri_ssj,registrationPassed:true,walkingHeadsIdentical:true},null,2)+'\n');
console.log(JSON.stringify(report));
