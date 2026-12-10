import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');

/** Public is authoritative. Sources in art/ are backups, never implicit inputs. */
export class MediaInputs {
  constructor(root=process.cwd()){this.root=root;this.entries={};}
  async load(){
    this.manifest=path.join(this.root,'art/media-backups/manifest.json');
    try{this.entries=JSON.parse(await fs.readFile(this.manifest,'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;}
    return this;
  }
  async prepare(relative){
    const target=path.resolve(this.root,'public',relative),publicRoot=path.resolve(this.root,'public')+path.sep;
    if(!target.startsWith(publicRoot))throw Error('Media path must stay in public/');
    const bytes=await fs.readFile(target),sha=hash(bytes);
    if(this.entries[relative]?.output===sha)return null; // No repeated lossy conversion.
    const backup=path.join('art/media-backups',path.dirname(relative),sha+'-'+path.basename(relative));
    const saved=path.join(this.root,backup);
    await fs.mkdir(path.dirname(saved),{recursive:true});
    try{await fs.writeFile(saved,bytes,{flag:'wx'});}catch(error){if(error.code!=='EEXIST')throw error;if(hash(await fs.readFile(saved))!==sha)throw Error('Corrupt media backup');}
    return {target,saved,backup,bytes,sha};
  }
  async publish(relative,input,output){
    if(hash(await fs.readFile(input.target))!==input.sha)throw Error('The image/audio changed during optimization; nothing was overwritten.');
    const smaller=output.length<input.bytes.length;
    if(smaller)await fs.writeFile(input.target,output);
    this.entries[relative]={input:input.sha,output:smaller?hash(output):input.sha,backup:input.backup};
    await fs.mkdir(path.dirname(this.manifest),{recursive:true});
    await fs.writeFile(this.manifest,JSON.stringify(this.entries,null,2)+'\n');
    return smaller;
  }
}
