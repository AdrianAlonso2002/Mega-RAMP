import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const root=fs.mkdtempSync(path.join(os.tmpdir(),'mega-ramp-art-packaging-'));
const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
try{
  for(const file of ['scripts/package-character-skins.cjs','scripts/package-scary-skins.cjs','scripts/batch_clean_characters.cjs','src/player/CharacterSkinCrops.json','art/character-skins','public/assets/characters']){
    const target=path.join(root,file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.cpSync(file,target,{recursive:true});
  }
  const approved=JSON.parse(fs.readFileSync('art/character-skins/current-art.json','utf8'));
  const files=Object.values(approved).flatMap(set=>Object.values(set.frames).map(frame=>frame.published));
  const before=Object.fromEntries(files.map(file=>[file,hash(path.join(root,file))]));
  const crops=JSON.parse(fs.readFileSync('src/player/CharacterSkinCrops.json','utf8'));
  execFileSync(process.execPath,['scripts/package-character-skins.cjs'],{cwd:root,windowsHide:true,timeout:120000,stdio:'pipe'});
  for(const file of files)assert.equal(hash(path.join(root,file)),before[file],file);
  const afterCrops=JSON.parse(fs.readFileSync(path.join(root,'src/player/CharacterSkinCrops.json'),'utf8'));
  for(const key of Object.keys(approved))assert.deepEqual(afterCrops[key],crops[key]);
  for(const file of ['preview.png','portraits-preview.png','scary-pairs-v4.png']){
    assert.ok(fs.existsSync(path.join(root,'reports/ui-review/character-packaging',file)));
    assert.ok(!fs.existsSync(path.join(root,'art/character-skins',file)));
  }
  const result={approvedFramesPreserved:files.length,approvedCropsPreserved:true,previewsOutsideArt:true,executedInTemporaryCopy:true};
  fs.writeFileSync('reports/qa/art-packaging.json',JSON.stringify(result,null,2)+'\n');console.log(result);
}finally{
  const target=path.resolve(root),tempRoot=path.resolve(os.tmpdir())+path.sep;
  if(!target.startsWith(tempRoot)||!path.basename(target).startsWith('mega-ramp-art-packaging-'))throw Error('Unexpected temporary directory');
  fs.rmSync(target,{recursive:true,force:true});
}
