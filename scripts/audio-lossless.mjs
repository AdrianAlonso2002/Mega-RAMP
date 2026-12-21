import fs from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import ffmpeg from '@ffmpeg-installer/ffmpeg';
import { MediaInputs } from './lib/media-inputs.mjs';

function run(args) {
  const result = spawnSync(ffmpeg.path, ['-nostdin', '-hide_banner', '-v', 'error', ...args],
    { encoding: 'utf8', windowsHide: true });
  if (result.status !== 0 || result.stderr) throw new Error(result.stderr || String(result.error));
  return result.stdout.trim();
}

function pcmHash(file) {
  return run(['-i', file, '-map', '0:a:0', '-c:a', 'pcm_f32le', '-f', 'hash', '-hash', 'sha256', '-']);
}

export async function auditAudio(publish = false) {
  const inputs = await new MediaInputs().load();
  const files = [];
  for (const name of await fs.readdir('public/audio', { recursive: true })) {
    if (!name.endsWith('.mp3') || name.includes('.lossless-')) continue;
    const relative = 'audio/' + name.replaceAll('\\', '/');
    const file = path.join('public', relative);
    const bytes = await fs.readFile(file);
    const decoded = pcmHash(file);
    const row = { relative, bytes: bytes.length, decoded, saved: 0 };
    files.push(row);
    // Keep gapless playback headers and all frames. Only consider large ID3v2 tags.
    if (bytes.toString('ascii', 0, 3) !== 'ID3') continue;
    const tagSize = bytes.subarray(6, 10).reduce((size, value) => size * 128 + value, 0);
    row.tagSize = tagSize;
    if (tagSize < 4096 || bytes[5] !== 0 || tagSize + 10 >= bytes.length) continue;
    const output = bytes.subarray(tagSize + 10);
    const temp = file + '.lossless-' + process.pid + '.mp3';
    await fs.writeFile(temp, output, { flag: 'wx' });
    try {
      if (pcmHash(temp) !== decoded) continue;
      row.recoverable = bytes.length - output.length;
      if (publish) {
        const input = await inputs.prepare(relative);
        if (input && input.bytes.equals(bytes) && await inputs.publish(relative, input, output)) {
          row.saved = row.recoverable;
        }
      }
    } finally {
      await fs.unlink(temp);
    }
  }
  return files;
}
