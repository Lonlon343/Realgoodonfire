// Cuts one clip and two stills per landing chapter from the demo video:
// public/landing/<key>.mp4 (H.264, keyframe every 15 frames, no audio,
// faststart), public/landing/<key>.jpg (first frame of the clip, poster) and
// public/landing/<key>-end.jpg (last frame of the clip, end still).
// Chapter bounds come from src/landing/chapters.js, resolved against the
// step times the recorder wrote to <workDir>/steps.json.
//
// Runs as the last stage of `npm run demo:video` (run.mjs) and on its own as
// `npm run demo:chapters` (re-cut after tuning offsets; needs the steps.json
// of the recording that produced public/demo-video.mp4).
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CHAPTERS, resolveChapterTimes } from '../../src/landing/chapters.js';
import { ffmpeg, probeVideo } from './encode.mjs';

const CLIP_CRF = 27;
const CLIP_GOP = 15;

export const cutChapters = async ({ steps, videoPath, outDir, chapters = CHAPTERS }) => {
  const { durationSeconds, fps } = await probeVideo(videoPath);
  const times = resolveChapterTimes(steps, chapters, durationSeconds);
  mkdirSync(outDir, { recursive: true });

  // Clips of chapters that no longer exist would ship unused.
  const keep = new Set(times.flatMap(({ key }) => [`${key}.mp4`, `${key}.jpg`, `${key}-end.jpg`]));
  readdirSync(outDir)
    .filter((name) => /\.(mp4|jpg)$/.test(name) && !keep.has(name))
    .forEach((name) => rmSync(path.join(outDir, name)));

  const clips = [];

  for (const { key, start, end } of times) {
    const clipPath = path.join(outDir, `${key}.mp4`);
    const posterPath = path.join(outDir, `${key}.jpg`);
    const endStillPath = path.join(outDir, `${key}-end.jpg`);

    // -ss before -i with re-encoding seeks frame-accurately; setpts lets the
    // first frame start at 0 even when the seek point falls between frames,
    // and -r keeps the source rate (a filtered stream defaults to 25 fps).
    await ffmpeg([
      '-ss', start.toFixed(3), '-i', videoPath,
      '-t', (end - start).toFixed(3),
      '-map', '0:v:0',
      '-vf', 'setpts=PTS-STARTPTS',
      '-an',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', String(CLIP_CRF), '-tune', 'animation',
      '-g', String(CLIP_GOP),
      '-profile:v', 'high', '-pix_fmt', 'yuv420p',
      '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
      '-r', String(fps),
      '-movflags', '+faststart',
      clipPath,
    ]);
    await ffmpeg(['-i', clipPath, '-frames:v', '1', '-q:v', '3', posterPath]);
    // Decodes the last half second and keeps overwriting: the file ends up
    // with the clip's final frame.
    await ffmpeg(['-sseof', '-0.5', '-i', clipPath, '-update', '1', '-q:v', '3', endStillPath]);

    const facts = await probeVideo(clipPath);
    clips.push({
      key,
      start,
      end,
      durationSeconds: facts.durationSeconds,
      bytes: facts.bytes,
      posterBytes: statSync(posterPath).size,
      endStillBytes: statSync(endStillPath).size,
    });
  }

  return clips;
};

export const printClips = (clips, outDir) => {
  console.log(`Chapter clips: ${outDir}`);
  clips.forEach(({ key, start, end, durationSeconds, bytes, posterBytes, endStillBytes }) => {
    console.log(`  ${key.padEnd(10)} ${start.toFixed(2)}–${end.toFixed(2)} s -> ${durationSeconds.toFixed(2)} s, ${(bytes / 1e3).toFixed(0)} kB, poster ${(posterBytes / 1e3).toFixed(0)} kB, end still ${(endStillBytes / 1e3).toFixed(0)} kB`);
  });
};

const main = async () => {
  const rootDir = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
  const workDir = path.resolve(process.env.DEMO_VIDEO_WORKDIR || path.join(rootDir, '.demo-video'));
  const stepsPath = path.join(workDir, 'steps.json');
  const videoPath = path.join(rootDir, 'public', 'demo-video.mp4');
  const outDir = path.join(rootDir, 'public', 'landing');

  if (!existsSync(stepsPath)) {
    throw new Error(`${stepsPath} is missing. Run npm run demo:video first; it records the step times.`);
  }

  const steps = JSON.parse(readFileSync(stepsPath, 'utf8'));
  printClips(await cutChapters({ steps, videoPath, outDir }), outDir);
};

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(`demo:chapters failed: ${error.message}`);
    process.exit(1);
  });
}
