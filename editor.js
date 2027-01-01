const ffmpeg = process.env.FFMPEG_PATH || 'ffmpeg';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
const run = promisify(execFile);
const FX = { hd: 'unsharp=5:5:0.8', bw: 'hue=s=0', warm: 'colorbalance=rs=.15:bs=-.15', bright: 'eq=brightness=0.06:saturation=1.3', vintage: 'curves=preset=vintage' };
export async function edit({ file, song, effect, video }) {
  if (typeof file !== 'string' || !file || file.length > 40000000 || (song && (typeof song !== 'string' || song.length > 40000000))) throw new Error('Invalid or oversized media file');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'm-'));
  try {
    const input = path.join(dir, 'in'), audio = path.join(dir, 'song'), out = path.join(dir, video ? 'out.mp4' : 'out.jpg');
    await fs.writeFile(input, Buffer.from(file, 'base64'));
    const args = ['-y', '-i', input];
    if (video && song) { await fs.writeFile(audio, Buffer.from(song, 'base64')); args.push('-stream_loop', '-1', '-i', audio, '-map', '0:v:0', '-map', '1:a:0', '-shortest'); }
    const size = video ? "scale=-2:'min(1080,ih*2)'," : '';
    args.push('-vf', size + (FX[effect] || FX.hd) + (video ? ',scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p' : ''));
    if (video) args.push('-t', '300'); else args.push('-frames:v', '1');
    try { await run(ffmpeg, [...args, out], { timeout: 240000, maxBuffer: 8 * 1024 * 1024 }); } catch { throw new Error('Editing failed. Check that FFmpeg is installed and the uploaded media is valid.'); }
    return `data:${video ? 'video/mp4' : 'image/jpeg'};base64,` + (await fs.readFile(out)).toString('base64');
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
}
