import {afterEach,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {CharacterPreview} from '../src/ui/CharacterPreview';
import {retainSharedTexture} from '../src/rendering/StageResources';

afterEach(()=>vi.unstubAllGlobals());
function preview(){
  const instance=Object.create(CharacterPreview.prototype) as any;
  Object.assign(instance,{scene:new THREE.Scene(),sparkles:[],collectibles:[],isDestroyed:false,animRafId:null,
    renderer:{dispose:vi.fn(),forceContextLoss:vi.fn()},canvasEl:{removeEventListener:vi.fn()},canvasWrapEl:{removeEventListener:vi.fn()},container:{innerHTML:'preview'}});
  vi.stubGlobal('window',{removeEventListener:vi.fn()});
  return instance;
}
it('keeps burst resources alive until its last particle, then releases both exactly once',()=>{
  const p=preview();p.spawnSparkleBurst(new THREE.Vector3(),3);
  const particles=[...p.sparkles],geometry=vi.spyOn(particles[0].mesh.geometry,'dispose'),material=vi.spyOn(particles[0].mesh.material,'dispose');
  particles[0].maxLife=.1;particles[1].maxLife=particles[2].maxLife=.8;
  p.updateSparkles(.2);expect(p.sparkles).toHaveLength(2);expect(geometry).not.toHaveBeenCalled();expect(material).not.toHaveBeenCalled();
  p.updateSparkles(1);expect(p.sparkles).toHaveLength(0);expect(geometry).toHaveBeenCalledOnce();expect(material).toHaveBeenCalledOnce();
  p.destroy();expect(geometry).toHaveBeenCalledOnce();expect(material).toHaveBeenCalledOnce();
});
it('releases the complete preview on exit while preserving shared character textures, and can be destroyed twice',()=>{
  const p=preview(),floor=new THREE.Texture(),portrait=retainSharedTexture(new THREE.Texture());
  const mesh=new THREE.Mesh(new THREE.CircleGeometry(),new THREE.MeshBasicMaterial({map:floor})),sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:portrait}));
  p.scene.add(mesh,sprite);p.spawnSparkleBurst(new THREE.Vector3(),14);
  const geometry=vi.spyOn(mesh.geometry,'dispose'),material=vi.spyOn(mesh.material,'dispose'),texture=vi.spyOn(floor,'dispose'),shared=vi.spyOn(portrait,'dispose'),spriteMaterial=vi.spyOn(sprite.material,'dispose');
  const burst=p.sparkles[0].burst,burstGeometry=vi.spyOn(burst.geometry,'dispose'),burstMaterial=vi.spyOn(burst.material,'dispose');
  p.destroy();p.destroy();
  for(const dispose of [geometry,material,texture,spriteMaterial,burstGeometry,burstMaterial,p.renderer.dispose,p.renderer.forceContextLoss])expect(dispose).toHaveBeenCalledOnce();
  expect(shared).not.toHaveBeenCalled();expect(p.scene.children).toHaveLength(0);expect(p.sparkles).toHaveLength(0);
});
