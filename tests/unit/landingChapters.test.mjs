import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CHAPTERS,
  DEFAULT_STATUS_BAR,
  clipUrl,
  endStillUrl,
  posterUrl,
  resolveChapterTimes,
} from '../../src/landing/chapters.js';

const readRepoFile = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

// Step times that reproduce the spike bounds measured on the old demo video.
const SPIKE_STEPS = [
  { name: 'home as guest', time: 0 },
  { name: 'search', time: 6.3 },
  { name: 'scanner', time: 9.5 },
  { name: 'rating', time: 14.3 },
  { name: 'dupe vote', time: 27.3 },
  { name: 'hype', time: 30.55 },
  { name: 'profile', time: 34.7 },
];

// The offset table of the plan, kept here so the arithmetic stays checked
// even after CHAPTERS is re-tuned to a new recording.
const PLAN_OFFSETS = [
  { key: 'entdecken', from: { step: 'home as guest', offset: 0 }, to: { step: 'search', offset: -0.5 } },
  { key: 'scannen', from: { step: 'search', offset: -0.1 }, to: { step: 'rating', offset: -0.9 } },
  { key: 'bewerten', from: { step: 'rating', offset: -0.8 }, to: { step: 'dupe vote', offset: -0.4 } },
  { key: 'dupes', from: { step: 'dupe vote', offset: 0.1 }, to: { step: 'hype', offset: 0.15 } },
  { key: 'hype', from: { step: 'hype', offset: 0.85 }, to: { step: 'profile', offset: 0.5 } },
];

const SPIKE_BOUNDS = [
  { key: 'entdecken', start: 0.0, end: 5.8 },
  { key: 'scannen', start: 6.2, end: 13.4 },
  { key: 'bewerten', start: 13.5, end: 26.9 },
  { key: 'dupes', start: 27.4, end: 30.7 },
  { key: 'hype', start: 31.4, end: 35.2 },
];

// Committed step times of the recording that produced public/demo-video.mp4
// (40.33 s), and the clip bounds checked against its frames.
const RECORDED_STEPS = JSON.parse(readRepoFile('scripts/demo-video/steps.json'));
const RECORDED_DURATION = 40.33;
const RECORDED_BOUNDS = [
  { key: 'entdecken', start: 0.0, end: 6.316 },
  { key: 'scannen', start: 6.316, end: 13.549 },
  { key: 'bewerten', start: 14.149, end: 27.932 },
  { key: 'dupes', start: 28.432, end: 31.682 },
  { key: 'hype', start: 32.832, end: 36.582 },
];

const assertBounds = (actual, expected) => {
  assert.equal(actual.length, expected.length);
  expected.forEach((bound, index) => {
    assert.equal(actual[index].key, bound.key);
    assert.ok(Math.abs(actual[index].start - bound.start) <= 0.01, `${bound.key} start ${actual[index].start} != ${bound.start}`);
    assert.ok(Math.abs(actual[index].end - bound.end) <= 0.01, `${bound.key} end ${actual[index].end} != ${bound.end}`);
  });
};

const withOffset = (chapters, key, side, offset) => chapters.map((chapter) => (
  chapter.key === key ? { ...chapter, [side]: { ...chapter[side], offset } } : chapter
));

describe('resolveChapterTimes', () => {
  it('reproduces the spike bounds from the plan offsets', () => {
    assertBounds(resolveChapterTimes(SPIKE_STEPS, PLAN_OFFSETS, 36), SPIKE_BOUNDS);
  });

  it('cuts the recording of 2026-12-22 into the tuned clip bounds', () => {
    assertBounds(resolveChapterTimes(RECORDED_STEPS, CHAPTERS, RECORDED_DURATION), RECORDED_BOUNDS);
  });

  it('throws on an unknown step', () => {
    const chapters = PLAN_OFFSETS.map((chapter, index) => (
      index === 2 ? { ...chapter, to: { step: 'no such step', offset: 0 } } : chapter
    ));
    assert.throws(() => resolveChapterTimes(SPIKE_STEPS, chapters, 36), /no such step/);
  });

  it('throws when a chapter starts at or after its end', () => {
    const chapters = withOffset(PLAN_OFFSETS, 'dupes', 'to', -3.5);
    assert.throws(() => resolveChapterTimes(SPIKE_STEPS, chapters, 36), /dupes/);
  });

  it('throws on overlapping chapters', () => {
    const chapters = withOffset(PLAN_OFFSETS, 'scannen', 'to', 0.5);
    assert.throws(() => resolveChapterTimes(SPIKE_STEPS, chapters, 36), /overlap/);
  });

  it('throws when a chapter ends beyond the video', () => {
    assert.throws(() => resolveChapterTimes(SPIKE_STEPS, PLAN_OFFSETS, 35), /hype/);
  });

  it('throws when a chapter starts before the video', () => {
    const chapters = withOffset(PLAN_OFFSETS, 'entdecken', 'from', -0.2);
    assert.throws(() => resolveChapterTimes(SPIKE_STEPS, chapters, 36), /entdecken/);
  });
});

describe('CHAPTERS', () => {
  it('has the five landing chapters with copy and a rotation', () => {
    assert.deepEqual(CHAPTERS.map((chapter) => chapter.key), ['entdecken', 'scannen', 'bewerten', 'dupes', 'hype']);
    CHAPTERS.forEach((chapter) => {
      ['eyebrow', 'title', 'text'].forEach((field) => {
        assert.equal(typeof chapter[field], 'string', `${chapter.key}.${field}`);
        assert.ok(chapter[field].length > 0, `${chapter.key}.${field}`);
      });
      assert.equal(chapter.rotation.length, 2, chapter.key);
      chapter.rotation.forEach((value) => assert.ok(Number.isFinite(value), chapter.key));
      ['from', 'to'].forEach((side) => {
        assert.equal(typeof chapter[side].step, 'string', `${chapter.key}.${side}`);
        assert.ok(Number.isFinite(chapter[side].offset), `${chapter.key}.${side}`);
      });
    });
  });
});

describe('clip URLs', () => {
  it('returns clip, poster and end still of a chapter', () => {
    assert.equal(clipUrl('dupes'), '/landing/dupes.mp4');
    assert.equal(posterUrl('dupes'), '/landing/dupes.jpg');
    assert.equal(endStillUrl('dupes'), '/landing/dupes-end.jpg');
  });
});

describe('chapter status-bar colours', () => {
  it('gives every chapter a #RRGGBB statusBar', () => {
    for (const chapter of CHAPTERS) {
      assert.match(chapter.statusBar ?? '', /^#[0-9A-F]{6}$/i, `chapter "${chapter.key}"`);
    }
  });

  it('defaults to the page colour token', () => {
    const page = readRepoFile('src/index.css').match(/--color-page:\s*(#[0-9A-Fa-f]{6})/)[1];
    assert.equal(DEFAULT_STATUS_BAR.toUpperCase(), page.toUpperCase());
  });
});
