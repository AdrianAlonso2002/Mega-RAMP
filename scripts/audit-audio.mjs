import { auditAudio } from './audio-lossless.mjs';
const files = await auditAudio();
console.log(JSON.stringify(files, null, 2));
