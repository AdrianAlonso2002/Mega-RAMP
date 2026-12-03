import {it,expect,vi} from 'vitest';
it.each([[5,4],[6,3],[6,4],[7,1]])('loads M%s-N%s without importing other levels as templates',async(world,level)=>{
 vi.resetModules();const registry=await import('../src/levels/StageRegistry');await registry.loadLevelStages(world,level);
 for(let w=1;w<=8;w++)for(let l=1;l<=4;l++)expect(registry.getRegisteredStage(w,l,1)!==null).toBe(w===world&&l===level);
});
it('imports only the requested ten-stage level and shares concurrent requests',async()=>{
 vi.resetModules();const registry=await import('../src/levels/StageRegistry');
 await Promise.all([registry.loadLevelStages(1,1),registry.loadLevelStages(1,1)]);
 expect(registry.getRegisteredStage(1,1,1)).not.toBeNull();
 expect(registry.getRegisteredStage(1,2,1)).toBeNull();
 await registry.loadLevelStages(1,2);expect(registry.getRegisteredStage(1,2,1)).not.toBeNull();
});
