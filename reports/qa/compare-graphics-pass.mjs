import {readFileSync,writeFileSync} from 'node:fs';
import sharp from 'sharp';

const read = label => JSON.parse(readFileSync('reports/qa/graphics-'+label+'.json','utf8')).results;
const before=read('before'), after=read(process.argv[2]??'after');
const directory='reports/ui-review/graphics-pass';
const names=['Villamanta','San Juan','Mesegal','Carabanchel','Asturias','Londres','Japón','Noruega'];
const median=values=>[...values].sort((a,b)=>a-b)[Math.floor(values.length/2)];
const rows=[];
for(const width of [1280,780]){
  const panels=[];
  let y=40;
  for(const a of before.filter(row=>row.width===width)){
    const b=after.find(row=>row.width===width&&row.stage===a.stage);
    if(!b||a.quality!==b.quality||a.height!==b.height||String(a.camera)!==String(b.camera)||String(a.buffer)!==String(b.buffer))throw Error('Different camera or profile: '+a.stage);
    const images=['before','after'].map(label=>directory+'/'+[label,width,a.stage].join('-')+'.png');
    const [left,right]=await Promise.all(images.map(image=>sharp(image).removeAlpha().raw().toBuffer()));
    let changes=0;
    for(let i=0;i<left.length;i+=3){
      if(Math.abs(left[i]-right[i])+Math.abs(left[i+1]-right[i+1])+Math.abs(left[i+2]-right[i+2])>12)changes++;
    }
    rows.push({stage:a.stage,quality:a.quality,viewport:[width,a.height],buffer:a.buffer,
      drawCalls:[a.calls,b.calls],triangles:[a.triangles,b.triangles],geometries:[a.geometries,b.geometries],
      textures:[a.textures,b.textures],programs:[a.programs,b.programs],geometryBytes:[a.bufferBytes,b.bufferBytes],
      medianMs:[median(a.renderMs),median(b.renderMs)].map(n=>Number(n.toFixed(2))),
      changedPixelsPercent:Number((300*changes/left.length).toFixed(1))});
    const [w,l,s]=a.stage.split('-');
    const title='M'+w+'-N'+l+'-E'+s+' · '+names[Number(w)-1]+' · '+a.name;
    panels.push({input:Buffer.from('<svg width="960" height="28"><text x="12" y="20" font-family="Arial" font-size="16" fill="white">'+title+'</text></svg>'),left:0,top:y});
    y+=28;
    const h=Math.round(480*a.height/width);
    for(const [index,image] of images.entries()){
      panels.push({input:await sharp(image).resize(480,h).png().toBuffer(),top:y,left:index*480});
    }
    y+=h;
  }
  panels.push({input:Buffer.from('<svg width="960" height="40"><g fill="#addedd" font-family="Arial" font-weight="bold" font-size="19"><text x="12" y="28">ANTES</text><text x="492" y="28">DESPUÉS</text></g></svg>'),left:0,top:0});
  await sharp({create:{width:960,height:y,channels:3,background:'#172030'}}).composite(panels).png().toFile(directory+'/comparativa-'+width+'.png');
}
writeFileSync('reports/qa/graphics-comparison.json',JSON.stringify({method:'Chrome headless ANGLE SwiftShader. Fixed-stage render + synchronous readPixels, 4 warm-up, 15 samples. Geometry bytes are unique CPU-side typed arrays, not total VRAM.',rows},null,2)+'\n');
console.table(rows.map(r=>({stage:r.stage,quality:r.quality,calls:r.drawCalls.join('/'),tri:r.triangles.join('/'),ms:r.medianMs.join('/'),bytes:r.geometryBytes.join('/'),textures:r.textures.join('/'),change:r.changedPixelsPercent})));
