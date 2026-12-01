import {describe,it,expect} from 'vitest';
import {HudIconMotion} from '../src/ui/HudIconMotion';

function fixture(){
  const icons=Array.from({length:3},()=>({style:{transform:''}} as unknown as HTMLElement));
  const motion=new HudIconMotion(icons[0],icons[1],icons[2]);
  const scale=(index:number)=>Number(icons[index].style.transform.match(/scale\((.+)\)/)?.[1]??1);
  return {motion,icons,scale};
}
describe('HUD icon feedback',()=>{
  it('does not animate initial counters; grows on a gained life and shrinks on a lost life',()=>{
    const {motion,scale}=fixture();motion.update(5,12,0,60,0);
    expect(scale(0)).toBe(1);expect(scale(1)).toBe(1);
    motion.update(6,12,1,59,100);motion.update(6,12,1.1,58.9,190);expect(scale(0)).toBe(1.22);
    motion.update(6,12,2,58,900);expect(scale(0)).toBe(1);
    motion.resetBomb();motion.update(5,12,0,60,1000);motion.update(5,12,.1,59.9,1090);
    expect(scale(0)).toBe(.78);motion.update(5,12,.6,59.4,1600);expect(scale(0)).toBe(1);
  });
  it('reuses one bounded collectible pulse during a burst and settles after the last pickup',()=>{
    const {motion,scale}=fixture();motion.update(5,0,0,60,0);
    for(let i=1;i<=200;i++){
      motion.update(5,i,i*.01,60-i*.01,i*10);
      expect(scale(1)).toBeGreaterThanOrEqual(1);expect(scale(1)).toBeLessThanOrEqual(1.28);
    }
    motion.update(5,200,2.09,57.91,2090);expect(scale(1)).toBe(1.28);
    motion.update(5,200,2.39,57.61,2390);expect(scale(1)).toBeGreaterThan(1);
    motion.update(5,200,3,57,3000);expect(scale(1)).toBe(1);
    // Resetting stage totals is not a pickup.
    motion.resetItems();motion.update(5,85,0,60,3100);expect(scale(1)).toBe(1);
  });
  it('pulses at ten-second intervals, replaces that pulse with urgency, freezes with the clock and stops at zero',()=>{
    const {motion,scale}=fixture();motion.update(5,0,0,60,0);
    motion.update(5,0,9.99,50.01,1000);expect(scale(2)).toBe(1);
    motion.update(5,0,10,50,1010);motion.update(5,0,10.09,49.91,1100);expect(scale(2)).toBe(1.18);
    motion.update(5,0,19,41,2000);expect(scale(2)).toBe(1);
    motion.update(5,0,50,10,3000);expect(scale(2)).toBe(1);
    motion.update(5,0,50.1,9.9,3100);const urgent=scale(2);expect(urgent).toBeGreaterThan(1);
    motion.update(5,0,50.1,9.9,10000);expect(scale(2)).toBe(urgent);
    for(let remaining=9.9;remaining>0;remaining-=.031){motion.update(5,0,60-remaining,remaining,11000);expect(scale(2)).toBeLessThanOrEqual(1.24);}
    motion.update(5,0,60,0,12000);expect(scale(2)).toBe(1);
    motion.resetBomb();motion.update(5,0,0,60,12100);expect(scale(2)).toBe(1);
  });
  it('clears effects when hidden or disabled, without animating events that happened off screen',()=>{
    const {motion,scale}=fixture();motion.update(5,0,0,60,0);motion.update(6,1,1,59,10);motion.update(6,1,1.1,58.9,100);
    expect(scale(0)).toBeGreaterThan(1);motion.setVisible(false);expect(scale(0)).toBe(1);expect(scale(1)).toBe(1);
    motion.update(7,3,50.1,9.9,200);expect(scale(2)).toBe(1);motion.setVisible(true);
    motion.update(7,3,50.1,9.9,300);expect(scale(0)).toBe(1);expect(scale(1)).toBe(1);
    motion.setEnabled(false);motion.update(8,4,50.2,9.8,400);expect(scale(0)).toBe(1);expect(scale(1)).toBe(1);expect(scale(2)).toBe(1);
  });
});
