// Chapters of the desktop landing. Each chapter plays its own clip, cut from
// the recorded demo video (scripts/demo-video/chapters.mjs) into
// /landing/<key>.mp4 with the poster /landing/<key>.jpg.
//
// Clip bounds are given relative to the storyboard steps of the recorder
// (scripts/demo-video/record.mjs writes their video times to steps.json), so
// a new recording moves the chapters along with its steps. Offsets are
// seconds after (+) or before (-) the step's video time, tuned against 30 fps
// frame strips of the recording of 2026-12-22: every clip starts and stops on
// its own screen (no tap marker, loading state or transition of a neighbour).
// After a new recording, check each clip's frame grid again and re-cut with
// `npm run demo:chapters`.
//
// Pure module: imported by the browser bundle and by the Node cut script.
// statusBar: colour of the app's top edge in that clip (status-bar strip of
// the phone); re-measure after a new recording if the app header changes.
export const CHAPTERS = [
  {
    key: 'entdecken',
    statusBar: '#FCE3DF',
    eyebrow: 'Entdecken',
    title: 'Was gerade gehypt wird',
    text: 'Hype Radar, Neuheiten und Dupes auf einen Blick.',
    rotation: [0.06, -0.38],
    from: { step: 'home as guest', offset: 0 },
    to: { step: 'search', offset: -0.1 },
  },
  {
    key: 'scannen',
    statusBar: '#FCE1DE',
    eyebrow: 'Scannen',
    title: 'Barcode scannen, fertig',
    text: 'Produkt suchen oder scannen, die App findet es sofort.',
    rotation: [0.14, 0.42],
    from: { step: 'search', offset: -0.1 },
    to: { step: 'rating', offset: -1.2 },
  },
  {
    key: 'bewerten',
    statusBar: '#FDEFEF',
    eyebrow: 'Bewerten',
    title: 'Deine Meinung zählt',
    text: 'Sterne, Preis und Supermarkt in wenigen Sekunden.',
    rotation: [-0.04, -0.22],
    from: { step: 'rating', offset: -0.6 },
    to: { step: 'dupe vote', offset: -0.4 },
  },
  {
    key: 'dupes',
    statusBar: '#FCE1DE',
    eyebrow: 'Dupe-Alarm',
    title: 'Gleich gut, aber günstiger',
    text: 'Die Community stimmt ab, welcher Dupe wirklich mithält.',
    rotation: [0.1, 0.3],
    from: { step: 'dupe vote', offset: 0.1 },
    to: { step: 'hype', offset: 0.05 },
  },
  {
    key: 'hype',
    statusBar: '#FAFAFA',
    eyebrow: 'Hype Check',
    title: 'Lohnt sich der Hype?',
    text: 'Die beliebtesten Produkte, gefiltert nach deinem Supermarkt.',
    rotation: [0.0, 0.0],
    from: { step: 'hype', offset: 1.2 },
    to: { step: 'profile', offset: 0.65 },
  },
];

// Status-bar colour when a chapter gives none: the page colour (--color-page
// in src/index.css; tests/unit/landingChapters.test.mjs keeps both equal).
export const DEFAULT_STATUS_BAR = '#FDFDFD';

// Poster (first frame): shown until the clip plays. End still (last frame,
// the chapter's payoff): reduced motion, blocked autoplay, stopped state.
export const clipUrl = (key) => `/landing/${key}.mp4`;
export const posterUrl = (key) => `/landing/${key}.jpg`;
export const endStillUrl = (key) => `/landing/${key}-end.jpg`;

// Millisecond precision: keeps float noise (5.8000000001) out of the bounds.
const roundTime = (seconds) => Math.round(seconds * 1000) / 1000;

// Turns the step-relative bounds into seconds of the video.
// steps: [{ name, time }] as written by the recorder; duration: video length.
// Throws on an unknown step, an empty chapter, overlapping chapters or a
// bound outside [0, duration].
export const resolveChapterTimes = (steps, chapters, duration) => {
  const stepTimes = new Map(steps.map((step) => [step.name, step.time]));
  const at = (chapter, side) => {
    const { step, offset } = chapter[side];

    if (!stepTimes.has(step)) {
      throw new Error(`Chapter "${chapter.key}": unknown step "${step}" in "${side}".`);
    }

    return roundTime(stepTimes.get(step) + offset);
  };

  const times = chapters.map((chapter) => {
    const start = at(chapter, 'from');
    const end = at(chapter, 'to');

    if (start >= end) {
      throw new Error(`Chapter "${chapter.key}": start ${start} s is not before end ${end} s.`);
    }
    if (start < 0 || end > duration) {
      throw new Error(`Chapter "${chapter.key}": ${start}–${end} s lies outside the video (0–${duration} s).`);
    }

    return { key: chapter.key, start, end };
  });

  const ordered = [...times].sort((a, b) => a.start - b.start);
  ordered.slice(1).forEach((time, index) => {
    const previous = ordered[index];

    if (previous.end > time.start) {
      throw new Error(`Chapters "${previous.key}" and "${time.key}" overlap (${previous.end} s > ${time.start} s).`);
    }
  });

  return times;
};
