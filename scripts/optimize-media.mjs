import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import sharp from 'sharp';
import ffmpeg from '@ffmpeg-installer/ffmpeg';
import {MediaInputs} from './lib/media-inputs.mjs';

// Authored character sprites keep their tested pixels and alpha. Outline repair is
// an explicit, separate command; media optimization must never redraw a character.
const root=process.cwd(),inputs=await new MediaInputs(root).load();
const report={files:0,before:0,after:0,images:[],audio:null,skipped:0};
for(const name of await fs.readdir(path.join(root,'public/assets/maps'))){
 if(!/\.(png|jpg|jpeg)$/i.test(name))continue;
 const relative=`assets/maps/${name}`,input=await inputs.prepare(relative);
 if(!input){report.skipped++;continue;}
 const pipeline=sharp(input.bytes);
 const output=/\.png$/i.test(name)
  ?await pipeline.png({compressionLevel:9}).toBuffer()
  :await pipeline.jpeg({quality:90,mozjpeg:true,chromaSubsampling:'4:4:4'}).toBuffer();
 if(await inputs.publish(relative,input,output)){
  report.files++;report.before+=input.bytes.length;report.after+=output.length;
  report.images.push({file:relative,before:input.bytes.length,after:output.length});
 }
}
const relative='audio/menu1.mp3',input=await inputs.prepare(relative);
if(input){
 const temporary=path.join(root,`public/audio/menu1.optimized-${process.pid}.mp3`);
 try{
  const result=spawnSync(ffmpeg.path,['-y','-i',input.saved,'-map_metadata','-1','-codec:a','libmp3lame','-q:a','3',temporary],{windowsHide:true,encoding:'utf8'});
  if(result.status!==0)throw Error(result.stderr);
  const output=await fs.readFile(temporary);
  if(await inputs.publish(relative,input,output)){
   report.before+=input.bytes.length;report.after+=output.length;report.audio={before:input.bytes.length,after:output.length};
  }
 }finally{await fs.rm(temporary,{force:true});}
}else report.skipped++;
await fs.mkdir('reports',{recursive:true});
await fs.writeFile('reports/media-optimization.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({files:report.files,audio:report.audio,skipped:report.skipped,savedMB:((report.before-report.after)/1048576).toFixed(2)}));
