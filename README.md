# RealGood

Community app for supermarket products: scan a barcode, rate the product and
find cheaper alternatives ("dupes") that other users suggested.

- Web app: React 19, Vite 7, Tailwind 4, hosted on Vercel
- Android app: the same web build, packaged with Capacitor 8
- Backend: Firebase Authentication and Cloud Firestore
- Product data: Open Food Facts

## Setup

```bash
npm ci
cp .env.example .env   # fill in the Firebase web app values
npm run dev
```

The app is built for phones. Desktop browsers get a landing page; use the
device toolbar of the browser to see the app itself.

## Scripts

| Command           | Purpose                          |
| ----------------- | -------------------------------- |
| `npm run dev`     | Local dev server                 |
| `npm run lint`    | ESLint                           |
| `npm run build`   | Production build into `dist/`    |
| `npm run preview` | Serve the production build       |
| `npm run demo:video` | Record the landing page demo video |
| `npm run demo:chapters` | Re-cut the landing chapter clips |
| `npm run store:graphics` | Create the Play Store graphics in `docs/play-store/grafiken/` |

## Demo video

The video in the phone frame of the desktop landing page
(`public/demo-video.mp4`, poster `public/demo-poster.jpg`) is recorded
automatically from the real app:

```bash
npm run demo:video
```

The command starts the local Firestore and Auth emulators (project
`demo-realgood`), builds the app in emulator mode into `dist-demo/`, seeds
demo data, plays a fixed storyboard in a phone-sized headless Chromium
(home, search, barcode scan with a generated fake camera clip, rating with
login, dupe vote, hype filter, profile) and encodes the frames to H.264.
Everything runs offline: the Open Food Facts lookup is answered locally and
any other request to the internet fails the run. Work files (frames, logs,
failure screenshots) go to `.demo-video/`; the step times of the recording
go to `scripts/demo-video/steps.json` and are committed with the video.

The last stage cuts one clip per landing chapter into
`public/landing/<key>.mp4`, with its first frame as poster (`<key>.jpg`) and
its last frame as end still (`<key>-end.jpg`). Chapter bounds live in
`src/landing/chapters.js` as offsets to the storyboard steps; after tuning
them, `npm run demo:chapters` re-cuts the clips from the current video and
its committed `scripts/demo-video/steps.json`.

`npm run android:sync` removes the landing media (`landing/`,
`demo-video.mp4`, `demo-poster.jpg`) from `dist/` before `cap sync`: the app
never shows the desktop landing, so they stay out of the Android bundle.

Requirements:

- Java 21 or newer on `PATH` (Firebase emulators)
- Playwright Chromium: `npx playwright install chromium`
- `ffmpeg-static`: its binary is downloaded on the first run (npm with
  `ignore-scripts` skips the package's own install step)
- Free ports 8080, 9099 and 4317

All demo content is fictional: products, brands, barcodes (GS1 prefix 20)
and people are invented, there are no product photos and no real accounts.
The scripts live in `scripts/demo-video/` and are not part of the app bundle.
`VITE_USE_EMULATORS=true` switches a build to the emulators; never set it for
a real build.

## Firestore rules

`firestore.rules` and `firestore.indexes.json` in this repository are the
source of truth. After a change is merged, publish them:

```bash
npx firebase-tools deploy --only firestore:rules,firestore:indexes
```

Reports (`reports` collection) name exactly one target: `reviewId`,
`reportedUserId` or `reportedDupeId`. Clients can only create them; read and
handle them in the Firebase console. Publish the rules before a version that
reports users or dupes goes live, or those reports are refused.

The app no longer uses anonymous sign-in. Scanning (owner decision
2026-12-23), product creation, reviews, dupes, votes and reports require a real
account; guests can browse and read. Once this version is live (web and app),
the "Anonymous" provider can be disabled in the Firebase console under
Authentication, and the old anonymous users can be deleted there.

## Android

```bash
npm run android:sync     # web build + copy into android/
```

Then open `android/` in Android Studio to run it on a device. The web build
reads the `VITE_FIREBASE_*` values from `.env`, so a real `.env` must exist
before syncing a build that is meant for the store.

The app is locked to portrait (`android:screenOrientation` in the manifest).
Android 16 ignores that lock on large screens such as tablets.

Google login is switched off on every platform for now (decision 2026-12-23):
the Google provider is disabled in the Firebase project, and a native sign-in
for the Android app is planned. Sign-in uses email and password and the guest
session. `GOOGLE_LOGIN_ENABLED` in `src/utils/platform.js` brings the button
back on the web; the popup flow cannot complete inside the Android WebView, so
the app keeps it hidden either way.

### Release bundle for Google Play

1. Create an upload keystore once and keep it and its passwords outside the
   repository (losing it means asking Google to reset the upload key):

   ```bash
   keytool -genkeypair -v -keystore realgood-upload.jks -alias upload \
     -keyalg RSA -keysize 2048 -validity 10000
   ```

2. Copy `android/keystore.properties.example` to `android/keystore.properties`
   and fill in path, alias and passwords.
3. Raise `versionCode` in `android/app/build.gradle` by one for every upload
   (Play rejects a code it has already seen) and set `versionName`.
4. Build the bundle (needs JDK 21 and the Android SDK):

   ```bash
   npm run android:bundle
   ```

   The result is `android/app/build/outputs/bundle/release/app-release.aab`.
   Without `keystore.properties` the bundle is unsigned and Play refuses it.

Signing material (`*.jks`, `keystore.properties`) and `google-services.json`
are ignored by git and must never be committed. Device backup of app data is
switched off (`android:allowBackup="false"`).
