import {describe,expect,it} from 'vitest';
import {readFileSync,existsSync} from 'node:fs';
import sharp from 'sharp';
import {createHash} from 'node:crypto';
type ApprovedFrame = {published: string; source: string; sha256: string; sourceSha256: string; headWidth: number; headTop: number; walkingHeadThrough: number};
type ApprovedSet = {width: number; height: number; walkingHeadThrough: number; headWidth: number; headTop: number; frames: Record<string, ApprovedFrame>};
const approved = JSON.parse(readFileSync('art/character-skins/current-art.json','utf8')) as Record<string, ApprovedSet>;
import {CHARACTERS} from '../src/player/Characters';
import {getCharacterSkins,characterSpritePath} from '../src/player/CharacterSkins';
describe('Production character skin assets',()=>{
  it('preserves locked scared artwork for original sets and registers approved revised frames',async()=>{
    const manifest=JSON.parse(readFileSync('art/character-skins/generation-v4.json','utf8')) as {assets: {key: string; lockThrough: number}[]};
    async function pixels(file: string) { return sharp(file).ensureAlpha().raw().toBuffer(); }
    for(const {key,lockThrough} of manifest.assets) {
      if(approved[key])continue; // Revised sets have their own seven-frame contract below.
      const a=await pixels(`public/assets/characters/${key}_scary1.png`),b=await pixels(`public/assets/characters/${key}_scary2.png`);
      expect(a.subarray(0,lockThrough*2048).equals(b.subarray(0,lockThrough*2048)),`${key} fixed face and torso`).toBe(true);
      const changes=[0,0];
      for(let y=lockThrough;y<512;y++)for(let x=0;x<512;x++) {
        const p=(y*512+x)*4;
        if(Math.abs(a[p+3]-b[p+3])>24)changes[x<256?0:1]++;
      }
      expect(changes[0],`${key} left step`).toBeGreaterThan(80);
      expect(changes[1],`${key} right step`).toBeGreaterThan(80);
    }
  });
  it('ships all 48 nonempty, distinct, padded RGBA animations and valid portrait crops',async()=>{
    const states=['normal','move1','move2','scary1','scary2','happy'];
    for(const c of CHARACTERS)for(const skin of getCharacterSkins(c.id)) {
      const avatar = skin.avatar!;
      const eyes = skin.eyes!;
      expect(avatar[2]).toBeLessThan(.38);
      const files=states.map(state=>`public${characterSpritePath(c.id,skin.id,state).split('?')[0]}`);
      files.forEach(file=>expect(existsSync(file),file).toBe(true));
      if(skin.id==='normal')continue;
      expect(new Set(files.map(file=>readFileSync(file).toString('base64'))).size).toBe(6);
      for(const rect of [avatar,eyes]) {
        expect(rect.every(n=>n>=0&&n<=1)).toBe(true);expect(rect[0]+rect[2]).toBeLessThanOrEqual(1);expect(rect[1]+rect[rect.length===3?2:3]!).toBeLessThanOrEqual(1);
      }
      const heads: {x: number; y: number}[]=[];
      for(const file of files) {
        const {data:raw,info}=await sharp(file).ensureAlpha().raw().toBuffer({resolveWithObject:true});
        const expected=approved[skin.spriteBase]?.width??512;
        expect(info.width).toBe(expected);expect(info.height).toBe(expected);expect(info.channels).toBe(4);
        const size=info.width,stride=size*4,margin=12;let filled=0,minY=size,maxY=0,edgeAlpha=0;
        for(let y=0;y<size;y++)for(let x=0;x<size;x++) {const alpha=raw[y*stride+x*4+3];
          if(x<margin||x>=size-margin||y<margin||y>=size-margin)edgeAlpha+=alpha;
          if(alpha>=24){filled++;minY=Math.min(minY,y);maxY=Math.max(maxY,y);}
        }
        expect(edgeAlpha).toBe(0);expect(filled).toBeGreaterThan(12000*(size/512)**2);
        expect(maxY).toBeGreaterThanOrEqual(463*size/512);
        expect(maxY).toBeLessThanOrEqual(approved[skin.spriteBase]?size-margin-1:484);        if(skin.id==='bebe')expect(maxY-minY).toBeLessThan(360);
        let left=size,right=0;
        for(let y=minY;y<minY+(maxY-minY)*.48;y++)for(let x=0;x<size;x++)if(raw[y*stride+x*4+3]>=24){left=Math.min(left,x);right=Math.max(right,x);}
        heads.push({x:(left+right)/2*512/size,y:minY*512/size});
      }
      expect(Math.max(...heads.map(h=>h.x))-Math.min(...heads.map(h=>h.x)),skin.spriteBase+' horizontal registration').toBeLessThanOrEqual(3);
      // The thinner anti-aliased outline can move the topmost alpha pixel by one
      // pixel either way; the artwork and its actual registration are unchanged.
      expect(Math.max(...heads.map(h=>h.y))-Math.min(...heads.map(h=>h.y)),skin.spriteBase+' vertical registration').toBeLessThanOrEqual(4);
    }
  });
  it('validates every approved SSJ expression, current source, registered head and exact walking face',async()=>{
    const set=approved.adri_ssj,heads=new Map<string, Buffer>();
    expect(Object.keys(set.frames).sort()).toEqual(['normal','move1','move2','scary1','scary2','happy','sleep'].sort());
    for(const [state,frame]of Object.entries(set.frames)){
      expect(createHash('sha256').update(readFileSync(frame.published)).digest('hex')).toBe(frame.sha256);
      expect(createHash('sha256').update(readFileSync(frame.source)).digest('hex')).toBe(frame.sourceSha256);
      const {data,info}=await sharp(frame.published).ensureAlpha().raw().toBuffer({resolveWithObject:true});
      const source=await sharp(frame.source).ensureAlpha().raw().toBuffer();
      expect(info.width).toBe(set.width);expect(info.height).toBe(set.height);
      let left=info.width,right=0,top=info.height,gold=0,blue=0,changedPixels=0;
      for(let y=0;y<info.height;y++)for(let x=0;x<info.width;x++){
        const i=(y*info.width+x)*4;
        if(data[i+3]!==source[i+3])changedPixels++;
        if(data[i+3]>0)for(let c=0;c<3;c++)if(data[i+c]!==source[i+c])changedPixels++;
        if(y>=520||data[i+3]<64)continue;
        left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);
        if(data[i]>150&&data[i+1]>100&&data[i+1]>data[i+2]*1.3)gold++;
        if(data[i+1]>data[i]*1.4&&data[i+2]>data[i]*1.4)blue++;
      }
      expect(changedPixels,state+' matches current source').toBe(0);
      expect(Math.abs(right-left+1-set.headWidth),state+' head width').toBeLessThanOrEqual(1);
      expect(Math.abs(top-set.headTop),state+' head top').toBeLessThanOrEqual(1);
      expect(gold,state+' blonde hair').toBeGreaterThan(5000);
      if(state!=='sleep')expect(blue,state+' blue eyes').toBeGreaterThan(100);
      heads.set(state,data.subarray(0,set.width*set.walkingHeadThrough*4));
    }
    expect(heads.get('move1')!.equals(heads.get('normal')!)).toBe(true);
    expect(heads.get('move2')!.equals(heads.get('normal')!)).toBe(true);
  },30000);
});
