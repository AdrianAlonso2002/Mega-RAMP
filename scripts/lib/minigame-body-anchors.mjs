import sharp from 'sharp';
import {writeFile} from 'node:fs/promises';

/** Offline only: locate the opaque foot contact in each atlas cell. */
export async function writeBodyAnchors(atlas,destination){
 const width=128,height=176,{data,info}=await sharp(atlas).ensureAlpha().raw().toBuffer({resolveWithObject:true}),anchors=[];
 for(let row=0;row<4;row++){
  const frames=[];
  for(let frame=0;frame<7;frame++){
   const alpha=(x,y)=>data[((row*height+y)*info.width+frame*width+x)*4+3];
   let bottom=height-1;
   while(bottom>0&&!Array.from({length:width},(_,x)=>alpha(x,bottom)).some(a=>a>=128))bottom--;
   let left=width,right=0;
   for(let y=Math.max(0,bottom-14);y<=bottom;y++)for(let x=0;x<width;x++)if(alpha(x,y)>=128){left=Math.min(left,x);right=Math.max(right,x);}
   frames.push({x:(left+right)/2,y:bottom-1,radius:Math.round(Math.max(10,Math.min(30,(right-left+1)*.6))*10)/10});
  }
  anchors.push(frames);
 }
 await writeFile(destination,JSON.stringify(anchors,null,2)+'\n');
}
