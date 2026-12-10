import {describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {holdSceneMaterials} from '../src/rendering/MaterialDisposalGuard';

describe('Material lifetime during asynchronous preparation',()=>{
  it('delays cancellation disposal until preparation settles, then restores normal disposal',()=>{
    const material=new THREE.MeshBasicMaterial(),scene=new THREE.Scene(),disposed=vi.fn();
    scene.add(new THREE.Mesh(new THREE.BoxGeometry(),material));material.addEventListener('dispose',disposed);
    const original=material.dispose,release=holdSceneMaterials(scene);
    material.dispose();material.dispose();scene.clear();expect(disposed).not.toHaveBeenCalled();
    release();release();expect(disposed).toHaveBeenCalledTimes(1);expect(material.dispose).toBe(original);
    expect(Object.hasOwn(material,'dispose')).toBe(false);material.dispose();expect(disposed).toHaveBeenCalledTimes(2);
  });
  it('holds shared array, sprite and shadow materials until every concurrent preparation releases them',()=>{
    const scene=new THREE.Scene(),shared=new THREE.MeshBasicMaterial(),shadow=new THREE.MeshDepthMaterial(),sprite=new THREE.SpriteMaterial();
    const a=new THREE.Mesh(new THREE.BoxGeometry(),[shared,shared]);a.customDepthMaterial=shadow;
    scene.add(a,new THREE.Mesh(new THREE.BoxGeometry(),shared),new THREE.Sprite(sprite));
    const disposed=[shared,shadow,sprite].map(material=>{const callback=vi.fn();material.addEventListener('dispose',callback);return callback;});
    const first=holdSceneMaterials(scene),second=holdSceneMaterials(scene);
    for(const material of [shared,shadow,sprite])material.dispose();
    first();expect(disposed.every(callback=>callback.mock.calls.length===0)).toBe(true);
    second();expect(disposed.every(callback=>callback.mock.calls.length===1)).toBe(true);
  });
  it('preserves custom disposal and does not dispose retained materials when preparation succeeds',()=>{
    const scene=new THREE.Scene(),material=new THREE.MeshBasicMaterial();scene.add(new THREE.Mesh(new THREE.BoxGeometry(),material));
    const custom=vi.fn();material.dispose=custom;const descriptor=Object.getOwnPropertyDescriptor(material,'dispose');
    holdSceneMaterials(scene)();expect(custom).not.toHaveBeenCalled();expect(Object.getOwnPropertyDescriptor(material,'dispose')).toEqual(descriptor);
    const release=holdSceneMaterials(scene);material.dispose();release();expect(custom).toHaveBeenCalledTimes(1);expect(custom.mock.contexts[0]).toBe(material);
  });
});
