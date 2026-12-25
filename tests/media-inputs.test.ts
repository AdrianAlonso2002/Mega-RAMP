import {afterEach,beforeEach,expect,it} from 'vitest';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';
import {MediaInputs} from '../scripts/lib/media-inputs.mjs';
let root: string;
beforeEach(async()=>{root=await fs.mkdtemp(path.join(os.tmpdir(),'mega-ramp-media-test-'));await fs.mkdir(path.join(root,'public/assets/maps'),{recursive:true});await fs.mkdir(path.join(root,'art/source/media/assets/maps'),{recursive:true});});
afterEach(async()=>{const p=path.resolve(root);if(!p.startsWith(path.resolve(os.tmpdir())+path.sep)||!path.basename(p).startsWith('mega-ramp-media-test-'))throw Error('Unexpected temporary folder');await fs.rm(p,{recursive:true,force:true});});
it('uses the updated public image, never an obsolete art source, and preserves a recoverable backup',async()=>{
  const current=Buffer.from('the new high resolution public image'),relative='assets/maps/world1.jpg';
  await fs.writeFile(path.join(root,'public',relative),current);await fs.writeFile(path.join(root,'art/source/media',relative),'obsolete art');
  const inputs=await new MediaInputs(root).load(),input=await inputs.prepare(relative);
  expect(input.bytes.equals(current)).toBe(true);expect((await fs.readFile(input.saved)).equals(current)).toBe(true);
  await inputs.publish(relative,input,Buffer.from('optimized'));
  expect(await fs.readFile(input.target,'utf8')).toBe('optimized');
  expect(await (await new MediaInputs(root).load()).prepare(relative)).toBeNull();
  await fs.writeFile(input.target,'a newer public image');
  const next=await inputs.prepare(relative);expect(next.bytes.toString()).toBe('a newer public image');
});
it('does not replace a file changed by its author while optimization is running',async()=>{
  const relative='assets/maps/world1.jpg',target=path.join(root,'public',relative);
  await fs.writeFile(target,'current version');const inputs=await new MediaInputs(root).load(),input=await inputs.prepare(relative);
  await fs.writeFile(target,'edited meanwhile');await expect(inputs.publish(relative,input,Buffer.from('small'))).rejects.toThrow('changed during');
  expect(await fs.readFile(target,'utf8')).toBe('edited meanwhile');
});
it('keeps the original if compression is larger and does not encode it repeatedly',async()=>{
  const relative='assets/maps/world1.jpg',target=path.join(root,'public',relative);await fs.writeFile(target,'image');
  const inputs=await new MediaInputs(root).load(),input=await inputs.prepare(relative);
  expect(await inputs.publish(relative,input,Buffer.from('much larger image'))).toBe(false);
  expect(await fs.readFile(target,'utf8')).toBe('image');expect(await inputs.prepare(relative)).toBeNull();
});
