# Desktop landing: 3D phone chapter tour — design (2026-12-22)

Status: draft for Leon's approval. Built after the throwaway spike on `spike/3d-phone`.

## Why
The desktop landing today is one screen with a flat CSS phone and a looping demo video that runs
on its own. It should look current (2026), let the visitor control the pace, and show the app in
clear steps. Goal of the page is unchanged: the visitor understands what RealGood does and scans the
QR code to open the app on the phone.

## Goals
- The page itself does not scroll while it fits the window. Scrolling (wheel, touchpad), swiping and
  the arrow keys step through five chapters; only the phone content and the chapter text change.
  Low windows get a compact layout; only when even that does not fit (e.g. 200 % zoom) the page
  scrolls normally as a last resort, and the arrow keys and dots still step the chapters.
- A real 3D phone (WebGL) shows the app recording on its screen and turns to a new pose per chapter;
  the mouse tilts it slightly.
- Each chapter plays its clip once and stops on its last frame (Leon, 2026-12-22). Revisiting a
  chapter plays it again.
- Smooth on a laptop with integrated graphics (measured in the spike: 58–61 fps on Intel Iris Xe,
  also with 4x CPU throttling).

## Non-goals
- No change for phones: they keep going straight into the app (`MobileGate`). iPads report a Mac
  user agent and see the landing; that stays.
- No live app inside the phone, no new recording storyboard.
- No third-party 3D model; the phone is built in code.

## Anti-goals (would be a failure even if it works)
- Scroll hijacking that traps the visitor: Impressum/Datenschutz, the QR code and the dots must stay
  reachable at all times, and the legal modal must receive normal scrolling.
- A page that is heavy for everyone: the 3D code may load only on the landing, never in the app.
- Motion for people who asked for less of it.

## Approaches
1. CSS-3D phone (layered HTML with perspective) — rejected: convincing only for small angles.
2. **WebGL phone with react-three-fiber** — chosen by Leon (2026-12-21/22) after the spike.
3. Pre-rendered 3D image sequences — rejected: heavy to produce and to change.

## Decided
- Stack: `three`, `@react-three/fiber`, `@react-three/drei` (versions from the spike: 0.180 / 9.8 / 10.7),
  loaded with `React.lazy` only by the landing. Spike size: 262 KB gzip for the 3D chunk.
- Phone: rounded body (`RoundedBox`), screen as a rounded-rect plane with the video as texture,
  a status-bar strip in the chapter's app colour above it with a small round punch-hole camera at
  the top centre (Leon), side buttons. Environment lighting from
  local `Lightformer`s in coral #FF7A66 and turquoise #14C8D4 (no HDR download).
- Rendering on demand only: a new video frame or an unsettled rotation triggers a frame; idle = no
  rendering. `dpr` capped at 1.5.
- Video delivery (built): one short clip per chapter with a poster and an end still, the next clip
  preloaded; bounds are step offsets resolved against the recorder's committed step times.
- Chapters (copy from the spike, start/end in seconds of the spike's demo video):
  Entdecken 0.0–5.8 · Scannen 6.2–13.4 · Bewerten 13.5–26.9 · Dupe-Alarm 27.4–30.7 · Hype Check 31.4–35.2.
- Step logic: wheel deltas accumulate to a threshold (40), one step per gesture, 850 ms lock; swipe
  > 40 px; ArrowUp/Down, PageUp/Down, Space; dots are buttons. Wheel is ignored while the legal
  modal is open.
- Layout: left headline, chapter text with `aria-live="polite"`, dots, QR code; right the canvas.
- Fallbacks: no WebGL 2, a lost context or a failed 3D chunk → flat phone with the chapter video;
  `prefers-reduced-motion` → fixed pose, no tilt, chapter changes without animation.

## Settled after the builder check (Claude's calls, for Leon to check)
- **Pause and reduced motion:** a small round play/replay button sits below the phone (keyboard
  reachable, `aria-label`, turquoise focus ring). Clips longer than 5 s can be paused there (WCAG
  2.2.2). With `prefers-reduced-motion`, or when `play()` is refused (iPad Low Power Mode), the
  chapter shows its end still (last frame, the chapter's payoff) and the button starts the clip;
  while a clip loads its poster (first frame) is shown; never a black screen.
- **Tablet portrait and small widths (< 1024 px):** one column, no page scroll while it fits — headline and
  chapter text on top, phone in the middle (canvas about 50 vh), dots and a smaller QR code at the
  bottom. The QR code is visible at every width.
- **Look:** the spike's page look is the target (Leon tested it and said "können so bauen"):
  eyebrow "RealGood", Poppins headline, coral fade background, hint "Scrollen zum Weiterblättern",
  dots with turquoise glow. The old subline returns in short form under the headline.
- **Recording pipeline:** the builder may change `scripts/demo-video/` and re-run
  `npm run demo:video`. The recorder writes its step times to the work folder; chapter bounds stay a
  hand-tuned table (step name plus offsets), and a new script cuts one clip per chapter from
  `public/demo-video.mp4` with `ffmpeg-static`. A test checks that every chapter lies inside the
  video and that chapters do not overlap.

## Builder's calls (the builder decides and notes the decision in the PR)
- Video delivery: one keyframe-dense video (spike: 4.3 MB) versus one short clip per chapter with the
  next one preloaded. Recommended: per-chapter clips.
- Keeping chapter times correct after a new `npm run demo:video`: recommended that the recorder
  writes the step times next to the video, so the chapters are not maintained by hand.
- File layout, component split, tests for the step logic, removal of the spike-only `?stats` and
  `?landing` switches and the `window.__spikeVideo` hook.

## Verification
- Unit tests for the step logic (threshold, bounds, lock).
- Screenshot run of all five chapters at 1440×900 and a 1024×768 check.
- Frame-rate check in a visible browser window on the Intel GPU (as in the spike).
- Manual check by Leon on laptop and iPad.
