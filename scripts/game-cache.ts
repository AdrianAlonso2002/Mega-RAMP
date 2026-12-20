import {createHash} from 'node:crypto';
import {readFileSync, readdirSync} from 'node:fs';
import {relative, join} from 'node:path';
import type {Plugin} from 'vite';

function digest(data:string|Uint8Array) {
  return createHash('sha256').update(data).digest('hex').slice(0,20);
}

export function gameCache():Plugin {
  return {
    name:'game-cache',
    enforce:'post',
    apply:'build',
    generateBundle(_,bundle) {
      const files:Record<string,[string,number]> = {};
      const shell=new Set(['index.html','assets/ui/cloud-bank.svg']);
      function add(path:string,data:string|Uint8Array){
        files[path]=[digest(data),Buffer.byteLength(data)];
      }
      for(const entry of readdirSync('public',{recursive:true,withFileTypes:true})){
        if(!entry.isFile()||!/[.](png|jpg|webp|svg|mp3|ogg|wav)$/i.test(entry.name))continue;
        const path=join(entry.parentPath,entry.name);
        add(relative('public',path).replaceAll('\\','/'),readFileSync(path));
      }
      for(const item of Object.values(bundle)){
        if(item.type==='chunk'){
          add(item.fileName,item.code);
          if(item.isEntry)shell.add(item.fileName);
        }else{
          add(item.fileName,item.source);
          if(item.fileName.endsWith('.css'))shell.add(item.fileName);
        }
      }
      function includeImports(path:string){
        const chunk=bundle[path];
        if(chunk?.type!=='chunk')return;
        for(const dependency of chunk.imports){
          if(shell.has(dependency))continue;
          shell.add(dependency);
          includeImports(dependency);
        }
      }
      for(const path of shell)includeImports(path);
      const manifest={revision:digest(JSON.stringify(files)),files,shell:[...shell]};
      const worker=readFileSync('scripts/game-cache.mjs','utf8');
      this.emitFile({type:'asset',fileName:'game-cache.js',source:worker.replace('GAME_MANIFEST',()=>JSON.stringify(manifest))});
    }
  };
}
