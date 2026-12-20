import {createServer} from 'vite';
const server=await createServer({
  configFile:'scripts/qa/vite.config.ts',
  cacheDir:'node_modules/.vite-models',
  server:{port:5189,hmr:false},
  plugins:[{
    name:'qa-toggle-repeated-scenery',
    enforce:'pre',
    transform(code,id){
      if(!id.endsWith('/levels/LevelBuilder.ts'))return;
      const call='repeatedSceneryIds(data.objects)';
      if(!code.includes(call))throw Error('Missing scenery pass');
      return code.replace(call,'globalThis.qaBaseline && !globalThis.qaParts ? undefined : '+call)
        .replace('mergeModelParts(rigidModels)','globalThis.qaParts && !globalThis.qaBaseline ? mergeModelParts(rigidModels) : 0');
    },
  }],
});
await server.listen();
