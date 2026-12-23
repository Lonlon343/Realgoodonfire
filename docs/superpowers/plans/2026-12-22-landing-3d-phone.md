# Desktop landing: 3D phone chapter tour — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the flat desktop landing with a non-scrolling five-chapter tour around a WebGL phone that plays one clip per chapter and stops on its last frame.
**Architecture:** Pure step logic and chapter table in `src/landing/`; the recorder logs step times, a cut script makes one clip and poster per chapter into `public/landing/`; a lazily loaded react-three-fiber `Phone3D` plays the clip of the active chapter; `DesktopLandingView` owns input, layout, fallbacks.
**Tech Stack:** React 19, Vite 7, Tailwind 4, three 0.180 / @react-three/fiber 9 / @react-three/drei 10, node:test, Playwright, ffmpeg-static.
**Spec:** `docs/superpowers/specs/2026-12-22-landing-3d-phone-design.md`
**Reference implementation (throwaway):** worktree `.claude/worktrees/spike-3d-phone`, files `src/spike/Phone3D.jsx`, `src/spike/chapters.js`, `src/views/DesktopLandingView.jsx`.

## Global Constraints
- The page does not scroll while it fits the window; low windows get a compact layout, and only content that still does not fit (zoom) scrolls as a last resort. 3D code only via `React.lazy` from the landing.
- Each chapter plays once and stops on its last frame; revisiting plays it again.
- Phones keep `MobileGate` behaviour; no `?landing`, `?stats` or `window.__spikeVideo` in shipped code.
- Colours only from tokens in `src/index.css` (brand, brand-strong, ink, accent, accent-mid, accent-strong, accent-soft, accent-muted); text contrast ≥ 4.5:1.
- QR code visible at every width; Impressum/Datenschutz always reachable; wheel ignored while the legal modal is open.
- `prefers-reduced-motion`: fixed pose, no tilt, no autoplay (end still + play button).
- Render on demand only, `dpr={[1, 1.5]}`.
- Git: English commit messages ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; builders commit locally, the overseer pushes.

## Review Focus
- Touchpad inertia: one physical swipe must advance exactly one chapter (lock 850 ms, accumulator reset).
- `play()` rejected (autoplay policy, iPad Low Power Mode): end still shown, button reads "Abspielen", no black screen.
- Last chapter + scroll down / first chapter + scroll up: index stays in bounds, no reload of the clip.
- Window resized across 1024 px: layout switches without page scroll and the canvas resizes.
- WebGL 2 unavailable, context lost or 3D chunk failed: flat phone with the same chapter clip and controls.

---

### Task 1: Step logic
**Files:** Create `src/landing/chapterStepper.js`, `tests/unit/chapterStepper.test.mjs`
**Interfaces — Produces:**
- `clampIndex(index: number, count: number): number`
- `WHEEL_THRESHOLD = 40`, `STEP_LOCK_MS = 850`, `SWIPE_THRESHOLD = 40`
- `createWheelState(): { acc: number, lockUntil: number }`
- `applyWheel(state, deltaY: number, now: number): { state, direction: -1 | 0 | 1 }` — accumulates while unlocked; at |acc| ≥ threshold returns sign and sets `lockUntil = now + STEP_LOCK_MS`, `acc = 0`; while locked returns 0 and keeps `acc = 0`.
- `swipeDirection(startY: number, endY: number): -1 | 0 | 1`
- `keyDirection(key: string): -1 | 0 | 1` (ArrowDown/PageDown/' ' → 1, ArrowUp/PageUp → -1)
- [ ] Tests: `clampIndex(5, 5) === 4`, `clampIndex(-1, 5) === 0`; three wheel events of 15 → third returns 1; a 120 event at t=0 returns 1, another at t=400 returns 0, at t=900 returns 1; inertia burst (20 events of 30 within 800 ms) yields exactly one step; swipe 50 px up → 1, 30 px → 0; `keyDirection('Tab') === 0`.
- [ ] Run `npm run test:unit` → FAIL; implement; → PASS; commit.

### Task 2: Chapter table, step log, clip cutting
**Files:** Create `src/landing/chapters.js`, `scripts/demo-video/chapters.mjs`, `tests/unit/landingChapters.test.mjs`; Modify `scripts/demo-video/record.mjs` (step log), `scripts/demo-video/run.mjs` (call cutting), `package.json` (`"demo:chapters": "node scripts/demo-video/chapters.mjs"`), `public/landing/*` (generated).
**Interfaces — Produces:**
- `CHAPTERS: Array<{ key, eyebrow, title, text, rotation: [x, y], from: { step, offset }, to: { step, offset } }>` with copy and rotations from the spike's `chapters.js`; keys `entdecken, scannen, bewerten, dupes, hype`.
- `resolveChapterTimes(steps: Array<{ name, time }>, chapters, duration): Array<{ key, start, end }>` (exported from `src/landing/chapters.js`, pure; throws on unknown step, start ≥ end, overlap, or bounds outside `[0, duration]`).
- Clip URLs: `/landing/<key>.mp4` (H.264, `-g 15`, crf 27, faststart, no audio), `/landing/<key>.jpg` (first frame, poster while loading) and `/landing/<key>-end.jpg` (last frame, end still for reduced motion and blocked autoplay).
- Step offsets (seconds, relative to the step's video time): entdecken from `home as guest`+0.0 to `search`−0.5 · scannen `search`−0.1 → `rating`−0.9 · bewerten `rating`−0.8 → `dupe vote`−0.4 · dupes `dupe vote`+0.1 → `hype`+0.15 · hype `hype`+0.85 → `profile`+0.5. These reproduce the spike bounds (0.0–5.8, 6.2–13.4, 13.5–26.9, 27.4–30.7, 31.4–35.2); verify against a 2 fps frame grid after cutting and adjust offsets so no clip shows the next screen.
- Recorder: on every `step(name)` push `{ name, frameIndex: frames.length }`; after recording write `<workDir>/steps.json` as `[{ name, time }]` with `time = frames[frameIndex].timestamp - frames[0].timestamp`.
- [ ] Tests (`landingChapters.test.mjs`): with the five steps above `resolveChapterTimes` returns the spike bounds ±0.01; unknown step throws; overlapping offsets throw; end beyond duration throws; every chapter has `eyebrow`, `title`, `text`, `rotation`.
- [ ] FAIL → implement → PASS; run `npm run demo:video` (JDK 21 on PATH, see README), then check the frame grid of each clip; commit code and generated `public/landing/`.

### Task 3: Phone3D component
**Files:** Create `src/landing/Phone3D.jsx`; Modify `package.json` (add `three`, `@react-three/fiber`, `@react-three/drei` at the spike versions).
**Interfaces — Consumes:** clip URLs from Task 2.
**Produces:** default export `Phone3D({ chapter, clipSrc, posterSrc, autoplay: boolean, reducedMotion: boolean, playToken: number, onPlaybackChange(state: 'playing' | 'ended' | 'paused' | 'blocked'), onContextLost() })`.
- Geometry, materials, lightformers, punch-hole camera and on-demand rendering as in the spike.
- Clip changes on `clipSrc`: load, then `play()` when `autoplay`; on rejection → `'blocked'`; on `ended` → `'ended'` (no restart). `playToken` increments mean "play from start" (replay button); a second control `pause` is driven by the parent through the same token pattern or a `paused` prop — builder's choice, note it in the PR.
- Preload the next chapter's clip (`<link rel="preload" as="video">` or hidden `video` with `preload="auto"`).
- `webglcontextlost` → `onContextLost()`.
- [ ] Lint, build; commit.

### Task 4: Landing view
**Files:** Modify `src/views/DesktopLandingView.jsx`; Create `src/landing/FlatPhone.jsx` (fallback with `<video>`, same props subset).
**Interfaces — Consumes:** Task 1 functions, `CHAPTERS`, `Phone3D`.
- Layout per spec: ≥ 1024 px two columns (left eyebrow "RealGood", Poppins headline with short subline, chapter block with `aria-live="polite"`, dots as `role="tab"` buttons, hint "Scrollen zum Weiterblättern", QR); < 1024 px one column without page scroll (text top, canvas ~50 vh, dots + smaller QR bottom).
- Play/replay/pause button below the phone: round, `aria-label` ("Abspielen" / "Pause" / "Nochmal abspielen"), turquoise focus ring, icons from `lucide-react`.
- Reduced motion: `autoplay={false}`, end still + button. No WebGL 2, context lost or failed 3D chunk: `FlatPhone`.
- Wheel listener `passive: false` on window, ignored while `legalOpen`.
- Remove the old flat-only markup; `public/demo-video.mp4` stays (other uses: README, poster).
- [ ] Lint, test, build; screenshots of all chapters at 1440×900, 1024×768 and 820×1180 with Playwright; commit.

### Task 5: Verify and clean up
- [ ] `npm run test:unit`, `npm run lint`, `npm run build` green; 3D chunk size noted.
- [ ] Frame-rate run in a visible window on the Intel GPU (`GALLIUM_DRIVER=d3d12`, `--use-angle=gl`): clip running and chapter change, DPR 1 and 2, CPU 4x throttled.
- [ ] Reduced-motion run (`page.emulateMedia({ reducedMotion: 'reduce' })`): no autoplay, button works.
- [ ] Push, PR against `main` stacked on PR #8, PR text in chat; delete `spike/3d-phone` locally and on GitHub, remove its worktree.
