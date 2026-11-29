import {it,expect,vi} from 'vitest';
it('imports only the requested ten-stage level and shares concurrent requests',async()=>{
 vi.resetModules();const registry=await import('../src/levels/StageRegistry');
 await Promise.all([registry.loadLevelStages(1,1),registry.loadLevelStages(1,1)]);
 expect(registry.getRegisteredStage(1,1,1)).not.toBeNull();
 expect(registry.getRegisteredStage(1,2,1)).toBeNull();
 await registry.loadLevelStages(1,2);expect(registry.getRegisteredStage(1,2,1)).not.toBeNull();
});
