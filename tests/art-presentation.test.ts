import {describe,it,expect} from 'vitest';
import * as THREE from 'three';
import {artDirection,panoramaStyle,surfaceFamily,SURFACE_STYLES} from '../src/rendering/ArtDirection';
import {ContactShadows} from '../src/rendering/ContactShadows';
import {WorldAtmosphere} from '../src/rendering/WorldAtmosphere';
import {SceneQuality} from '../src/rendering/SceneQuality';
import type {LevelData} from '../src/levels/LevelTypes';
const data:LevelData={id:'visual-test',world:6,level:3,stage:1,name:'Oxford',timeLimit:100,spawn:{x:0,y:1,z:0},objects:[]};
describe('Art direction and visual-only presentation',()=>{
  it('gives all 32 levels finite, distinct balanced profiles without sharing mutable state',()=>{
    const profiles=[];
    for(let w=1;w<=8;w++)for(let l=1;l<=4;l++){
      const art=artDirection(w,l);profiles.push(JSON.stringify(art));
      for(const value of [art.ambient,art.sunIntensity,art.fillIntensity,art.exposure,art.fogDensity,...art.sunOffset])expect(Number.isFinite(value)).toBe(true);
      expect(art.ambient+art.sunIntensity+art.fillIntensity).toBeLessThan(3.4);
      expect(art.fogDensity).toBeLessThan(.004);expect(art.exposure).toBeLessThan(1.1);
      const background=panoramaStyle(w,l);expect(background.haze).toBe(art.horizon);expect(background.tintOpacity).toBeLessThan(.7);
    }
    expect(new Set(profiles).size).toBe(32);
    const art=artDirection(5,4);art.sun=0;expect(artDirection(5,4).sun).not.toBe(0);
    expect(artDirection(5,3).fogDensity).toBeGreaterThan(artDirection(3,3).fogDensity);
    const cold=new THREE.Color(artDirection(5,4).sun);expect(cold.b).toBeGreaterThan(cold.r);
  });
  it('keeps indoor, dark, neon and aurora exceptions ahead of the world palette',()=>{
    expect(artDirection(6,2).weather).toBe('motes');expect(artDirection(6,2).fogDensity).toBe(0);
    expect(artDirection(8,3,{...data,name:'Viking Museum'}).interior).toBe(false);
    expect(artDirection(7,3).weather).toBe('motes');expect(artDirection(7,1).weather).toBe('petals');
    const aurora=artDirection(8,4);expect(aurora.weather).toBe('snow');expect(new THREE.Color(aurora.fill).g).toBeGreaterThan(new THREE.Color(aurora.fill).r);
    expect(artDirection(8,4,{...data,properties:{pitchBlack:true}})).toMatchObject({dark:true,weather:'none',fogDensity:0});
  });
  it('uses distinct world palettes, balanced sunlight and softer interiors without reclassifying dark stages',()=>{
    expect(new Set(Array.from({length:8},(_,i)=>artDirection(i+1,1).horizon)).size).toBe(8);
    const outdoor=artDirection(6,3,data),indoor=artDirection(6,3,{...data,name:'The Great Hall'}),night=artDirection(6,1,{...data,name:'Tinieblas',properties:{pitchBlack:true}});
    expect(outdoor.ambient+outdoor.sunIntensity+outdoor.fillIntensity).toBeLessThan(4);expect(indoor.interior).toBe(true);expect(indoor.sunIntensity).toBeLessThan(outdoor.sunIntensity);expect(indoor.weather).toBe('none');expect(night.dark).toBe(true);expect(night.weather).toBe('none');
    expect(artDirection(3,4,{...data,world:3,level:4,stage:9,name:'Ruta Nocturna'}).dark).toBe(true);
  });
  it('gives wood, stone, foliage, food, metal and glass coherent surface responses',()=>{
    for(const [hint,family] of [['mesa-madera','wood'],['oxford_college','stone'],['metal-acero','metal'],['Rodilla-sandwich','food'],['oxford_buzz','plastic'],['cristal','glass'],['árbol','foliage'],['river','liquid']] as const) expect(surfaceFamily(hint)).toBe(family);
    expect(surfaceFamily('market-sign')).not.toBe('liquid');expect(surfaceFamily('panel')).not.toBe('food');
    expect(SURFACE_STYLES.stone.roughness).toBeGreaterThan(SURFACE_STYLES.metal.roughness);expect(SURFACE_STYLES.foliage.metalness).toBe(0);
    const source=new THREE.MeshStandardMaterial({roughness:.3,metalness:.6});source.userData.graphicsSurface='wood';const mesh=new THREE.Mesh(new THREE.BoxGeometry(),source),quality=new SceneQuality();quality.setQuality('high');quality.prepare(mesh);
    expect(mesh.material.roughness).toBe(SURFACE_STYLES.wood.roughness);expect(mesh.material.metalness).toBe(0);expect(source.roughness).toBe(.3);expect(source.metalness).toBe(.6);quality.dispose();
  });
  it('adds a clear coat and restrained rim to the player only at high quality, retaining its transparent shell and sprite',()=>{
    const source=new THREE.MeshPhongMaterial({transparent:true,opacity:.55,depthWrite:false});source.userData.graphicsSurface='glass';source.userData.graphicsPlayerBall=true;
    const mesh:THREE.Mesh=new THREE.Mesh(new THREE.SphereGeometry(),source),sprite=new THREE.Sprite(new THREE.SpriteMaterial()),root=new THREE.Group(),quality=new SceneQuality();root.add(mesh,sprite);quality.prepare(root);const originalSprite=sprite.material;
    quality.setQuality('high');expect(mesh.material).toBeInstanceOf(THREE.MeshPhysicalMaterial);const high=mesh.material as THREE.MeshPhysicalMaterial;expect(high.clearcoat).toBe(.85);expect(high.opacity).toBe(.55);expect(high.depthWrite).toBe(false);expect(high.customProgramCacheKey()).toContain('ball-rim');expect(sprite.material).toBe(originalSprite);
    quality.setQuality('low');expect(mesh.material).toBeInstanceOf(THREE.MeshLambertMaterial);quality.dispose();expect(mesh.material).toBe(source);
  });
  it('keeps the same simple circular player shadow centred on narrow paths and beyond edges',()=>{
    const root=new THREE.Group(),floor=new THREE.Mesh(new THREE.BoxGeometry(.6,.2,8),new THREE.MeshBasicMaterial());floor.position.y=-.1;root.add(floor);root.updateWorldMatrix(true,true);
    const service=new ContactShadows();service.bind(data,root,[floor]);service.update(1,new THREE.Vector3(0,1,0));const shadow=service.group.children[1] as THREE.Mesh;
    expect(shadow.visible).toBe(true);const positions=shadow.geometry.getAttribute('position');expect(positions.count).toBeGreaterThan(0);
    const cached=shadow.geometry;service.update(1,new THREE.Vector3(0,1,0));expect(shadow.geometry).toBe(cached);
    expect(shadow.position.toArray()).toEqual([0,.265,0]);
    expect((shadow.material as THREE.MeshBasicMaterial).depthTest).toBe(false);
    service.update(1,new THREE.Vector3(2,1,0));expect(shadow.visible).toBe(true);expect(shadow.position.x).toBe(2);expect(shadow.geometry).toBe(cached);service.dispose();
  });
  it('follows the ball every frame independently of receiver motion, slope or height',()=>{
    const root=new THREE.Group(),floor=new THREE.Mesh(new THREE.BoxGeometry(6,.2,8),new THREE.MeshBasicMaterial());floor.position.y=-.1;root.add(floor);root.updateWorldMatrix(true,true);
    const geometry=floor.geometry,vertices=Float32Array.from(geometry.getAttribute('position').array),service=new ContactShadows();service.bind(data,root,[floor]);service.update(1,new THREE.Vector3(0,1,0));const shadow=service.group.children[1] as THREE.Mesh,close=(shadow.material as THREE.MeshBasicMaterial).opacity;
    const blob=shadow.geometry;
    service.update(1/240,new THREE.Vector3(0,5,0));expect((shadow.material as THREE.MeshBasicMaterial).opacity).toBe(close);expect(shadow.position.y).toBeCloseTo(4.265);
    floor.position.y=2;floor.rotation.z=.3;root.updateWorldMatrix(true,true);service.update(1/240,new THREE.Vector3(0,3,0));expect(shadow.position.y).toBeCloseTo(2.265);expect(shadow.rotation.x).toBe(-Math.PI/2);expect(shadow.rotation.z).toBe(0);expect(shadow.geometry).toBe(blob);
    expect(floor.geometry).toBe(geometry);expect(geometry.getAttribute('position').array).toEqual(vertices);expect(floor.position.y).toBe(2);service.dispose();
  });
  it('projects static contact shadows only under resting props and removes their cost in low mode',()=>{
    const root=new THREE.Group(),floor=new THREE.Mesh(new THREE.BoxGeometry(10,.2,10),new THREE.MeshBasicMaterial()),prop=new THREE.Mesh(new THREE.BoxGeometry(2,1,2),new THREE.MeshBasicMaterial());floor.position.y=-.1;prop.position.y=.5;prop.userData.levelObjectId='test-table';root.add(floor,prop);root.updateWorldMatrix(true,true);
    const stage:LevelData={...data,objects:[{id:'test-table',type:'decoration',position:{x:0,y:.5,z:0},rotation:{x:0,y:0,z:0},scale:{x:1,y:1,z:1},properties:{hasCollision:true,subType:'table'}}]};
    const service=new ContactShadows();service.bind(stage,root,[floor,prop]);expect(service.group.children[0].children).toHaveLength(1);service.setQuality('low');expect(service.group.children[0].children).toHaveLength(0);service.setQuality('high');expect(service.group.children[0].children).toHaveLength(1);service.dispose();
  });
  it('batches nearby contacts on a rotated floor identically in play and in the editor',()=>{
    const root=new THREE.Group(), floor=new THREE.Mesh(new THREE.BoxGeometry(16,.2,16));
    floor.position.set(6,-.1,6);
    floor.rotation.x=Math.PI; // The upward surface is the box's local -Y face.
    floor.userData.objectIndex=0;
    root.add(floor);
    const stage:LevelData={...data,objects:[{id:'floor',type:'platform',position:{x:6,y:-.1,z:6},rotation:{x:Math.PI,y:0,z:0},scale:{x:16,y:.2,z:16}}]};
    for(const x of [3,8]){
      const prop=new THREE.Mesh(new THREE.BoxGeometry(1,1,1));
      prop.position.set(x,.5,6);
      prop.userData.levelObjectId='bench-'+x;
      prop.userData.objectIndex=stage.objects.length;
      root.add(prop);
      stage.objects.push({id:prop.userData.levelObjectId,type:'decoration',position:{x,y:.5,z:6},
        scale:{x:1,y:1,z:1},rotation:{x:0,y:0,z:0},properties:{subType:'bench',hasCollision:true}});
    }
    const play=new ContactShadows(),preview=new ContactShadows();
    play.bind(stage,root,[floor]);
    preview.bindPreview(stage,root);
    for(let i=0;i<4;i++)preview.update(0);
    const patches=(service:ContactShadows)=>service.group.children[0].children as THREE.Mesh[];
    expect(patches(play)).toHaveLength(1);
    expect(patches(preview)).toHaveLength(1);
    const geometry=patches(play)[0].geometry;
    geometry.computeBoundingBox();
    expect(geometry.boundingBox!.min.x).toBeLessThan(3);
    expect(geometry.boundingBox!.max.x).toBeGreaterThan(8);
    expect(patches(preview)[0].geometry.getAttribute('position').array).toEqual(geometry.getAttribute('position').array);
    play.dispose();preview.dispose();
  });
  it('uses fixed particle budgets and suppresses weather and clouds inside or in darkness',()=>{
    const service=new WorldAtmosphere(),focus=new THREE.Vector3(),goal={mesh:new THREE.Group(),position:new THREE.Vector3(),reached:false};service.configure(artDirection(6,3,data));
    const particles=service.group.children[0] as THREE.Points;
    for(const [quality,count] of [['low',24],['medium',48],['high',128]] as const) {service.setQuality(quality);service.update(.1,focus,goal);expect(particles.geometry.drawRange.count).toBe(count);}
    service.configure(artDirection(6,3,{...data,name:'The Great Hall'}));service.update(.1,focus,goal);expect(particles.visible).toBe(false);expect(service.group.children.slice(3).every(c=>!c.visible)).toBe(true);
    service.configure(artDirection(6,1,{...data,properties:{pitchBlack:true}}));service.update(.1,focus,goal);expect(service.group.visible).toBe(false);service.dispose();
  });
});
