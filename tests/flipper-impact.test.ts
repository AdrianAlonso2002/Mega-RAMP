import {it,expect} from 'vitest';
import * as THREE from 'three';
import {flipperDistance,flipperImpact} from '../src/levels/world-07/FlipperImpact';

it('uses the scaled contact shape, including thicker and wider paddles',()=>{
 const p=new THREE.Vector3(5,1.1,1.2);
 expect(flipperDistance(p,new THREE.Vector3(1,1,1),10.8,-1)).toBeGreaterThan(.75);
 const scale=new THREE.Vector3(1,3,3);
 expect(flipperDistance(p.clone().divide(scale),scale,10.8,-1)).toBeLessThan(.75);
});
it.each([-1,1])('transfers surface speed on side %s without moving the ball or aiming at a goal',side=>{
 const p=new THREE.Vector3(-side*10,.5,0),before=p.clone(),scale=new THREE.Vector3(1,3,1),q=new THREE.Quaternion().setFromEuler(new THREE.Euler(70*Math.PI/180,0,0)),out=new THREE.Vector3(),normal=new THREE.Vector3();
 const shot=(distance:number,speed:number)=>{p.x=-side*distance;flipperImpact(p,scale,q,-side*speed,10.8,side,{x:3,y:0,z:0},out,normal);return out.clone();};
 const base=shot(2,4),tip=shot(10,4),slow=shot(10,2);
 expect(tip.y).toBeGreaterThan(base.y*4);expect(tip.y).toBeCloseTo(slow.y*2);expect(tip.x).toBe(3);
 expect(p).toEqual(before);expect(tip.y).toBeGreaterThan(45);
 expect(flipperImpact(p,scale,q,0,10.8,side,{x:0,y:0,z:0},out,normal)).toBe(false);
});
it('does not pull back a ball already moving faster than the paddle',()=>{
 expect(flipperImpact(new THREE.Vector3(10,0,0),new THREE.Vector3(1,1,1),new THREE.Quaternion(),4,10.8,-1,{x:0,y:0,z:-60},new THREE.Vector3(),new THREE.Vector3())).toBe(false);
});
