// Removes the desktop landing's media from dist/ before `cap sync` copies it
// into the Android app (npm run android:sync). The app never shows the
// landing (MobileGate renders the app on native platforms), so these files
// would only grow the download.
import { existsSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const distDir = path.resolve(fileURLToPath(new URL('..', import.meta.url)), 'dist');
const LANDING_MEDIA = ['landing', 'demo-video.mp4', 'demo-poster.jpg'];

if (!existsSync(distDir)) {
  console.error(`${distDir} is missing. Run npm run build first.`);
  process.exit(1);
}

for (const name of LANDING_MEDIA) {
  const target = path.join(distDir, name);
  if (existsSync(target)) {
    rmSync(target, { recursive: true });
    console.log(`removed dist/${name}`);
  }
}
