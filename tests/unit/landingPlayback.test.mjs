// Playback state machine of the landing phone (src/landing/playback.js),
// driven against a minimal fake <video>: EventTarget plus the members
// playback.js touches (src, paused, ended, currentTime, load, play, pause).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createPlayback } from '../../src/landing/playback.js';

const BASE = 'http://landing.test/';

class FakeVideo extends EventTarget {
  constructor() {
    super();
    this.currentSrc = '';
    this.paused = true;
    this.ended = false;
    this.currentTime = 0;
    this.playCalls = 0;
    this.loadCalls = 0;
    // 'play': play() resolves and fires 'playing'; 'block': rejects with
    // NotAllowedError; 'defer': the test settles it via settlePlay().
    this.mode = 'play';
    this.pending = [];
  }

  get src() {
    return this.currentSrc;
  }

  set src(value) {
    this.currentSrc = new URL(value, BASE).href; // the element reports absolute URLs
  }

  removeAttribute(name) {
    if (name === 'src') this.currentSrc = '';
  }

  load() {
    this.loadCalls += 1;
    this.paused = true;
    this.ended = false;
    this.currentTime = 0;
  }

  play() {
    this.playCalls += 1;
    if (this.mode === 'block') {
      return Promise.reject(Object.assign(new Error('not allowed'), { name: 'NotAllowedError' }));
    }
    if (this.mode === 'defer') {
      return new Promise((resolve, reject) => this.pending.push({ resolve, reject }));
    }
    this.startPlaying();
    return Promise.resolve();
  }

  startPlaying() {
    this.paused = false;
    this.ended = false;
    this.dispatchEvent(new Event('playing'));
  }

  pause() {
    if (this.paused) return;
    this.paused = true;
    this.dispatchEvent(new Event('pause'));
  }

  // The clip reaches its end: 'pause' right before 'ended', as in browsers.
  finish() {
    this.ended = true;
    this.paused = true;
    this.dispatchEvent(new Event('pause'));
    this.dispatchEvent(new Event('ended'));
  }
}

// Lets pending promise callbacks (play() rejections) run.
const flush = () => new Promise((resolve) => setImmediate(resolve));

const setup = ({ autoplay = true, paused = false, token = 0 } = {}) => {
  const video = new FakeVideo();
  const playback = createPlayback(video, token);
  const states = [];
  const detach = playback.attach();
  playback.setListener((state) => states.push(state));
  playback.setAutoplay(autoplay);
  playback.setPaused(paused);
  return { video, playback, states, detach };
};

describe('landing playback: load', () => {
  it('plays a clip right away with autoplay and reports playing once', async () => {
    const { video, playback, states } = setup();
    playback.load('/landing/entdecken.mp4');
    await flush();
    assert.equal(video.src, `${BASE}landing/entdecken.mp4`);
    assert.equal(video.loadCalls, 1);
    assert.equal(video.playCalls, 1);
    assert.deepEqual(states, ['playing']);
  });

  it('only loads without autoplay and reports paused', async () => {
    const { video, playback, states } = setup({ autoplay: false });
    playback.load('/landing/scannen.mp4');
    await flush();
    assert.equal(video.playCalls, 0);
    assert.deepEqual(states, ['paused']);
  });

  it('keeps a clip paused when the pause control is set before the load', async () => {
    const { video, playback, states } = setup({ paused: true });
    playback.load('/landing/scannen.mp4');
    await flush();
    assert.equal(video.playCalls, 0);
    assert.deepEqual(states, ['paused']);
  });

  it('reports the first state of every new clip again', async () => {
    const { playback, states } = setup();
    playback.load('/landing/entdecken.mp4');
    playback.load('/landing/scannen.mp4');
    await flush();
    assert.deepEqual(states, ['playing', 'playing']);
  });
});

describe('landing playback: blocked play()', () => {
  it('reports blocked when the browser refuses autoplay', async () => {
    const { video, playback, states } = setup();
    video.mode = 'block';
    playback.load('/landing/bewerten.mp4');
    await flush();
    assert.deepEqual(states, ['blocked']);
  });

  it('plays from start on a replay after a block (user gesture)', async () => {
    const { video, playback, states } = setup();
    video.mode = 'block';
    playback.load('/landing/bewerten.mp4');
    await flush();
    video.mode = 'play';
    video.currentTime = 1.5;
    playback.replay(1);
    await flush();
    assert.equal(video.currentTime, 0);
    assert.deepEqual(states, ['blocked', 'playing']);
  });

  it('ignores the AbortError of a superseded play()', async () => {
    const { video, playback, states } = setup();
    video.mode = 'defer';
    playback.load('/landing/bewerten.mp4');
    video.pending[0].reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
    await flush();
    assert.deepEqual(states, []);
  });
});

describe('landing playback: end of a clip', () => {
  it('reports ended (not paused) and stays there', async () => {
    const { video, playback, states } = setup();
    playback.load('/landing/dupes.mp4');
    video.finish();
    await flush();
    assert.deepEqual(states, ['playing', 'ended']);
  });

  it('does not restart an ended clip when the pause control is released', async () => {
    const { video, playback, states } = setup();
    playback.load('/landing/dupes.mp4');
    playback.setPaused(true);
    video.finish();
    playback.setPaused(false);
    await flush();
    assert.equal(video.playCalls, 1);
    assert.equal(states.at(-1), 'ended');
  });

  it('plays an ended clip again on a new replay token', async () => {
    const { video, playback, states } = setup();
    playback.load('/landing/dupes.mp4');
    video.finish();
    playback.replay(1);
    await flush();
    assert.equal(video.playCalls, 2);
    assert.deepEqual(states, ['playing', 'ended', 'playing']);
  });
});

describe('landing playback: pause and resume', () => {
  it('pauses and resumes from the current position', async () => {
    const { video, playback, states } = setup();
    playback.load('/landing/hype.mp4');
    video.currentTime = 2;
    playback.setPaused(true);
    assert.equal(video.paused, true);
    playback.setPaused(false);
    await flush();
    assert.equal(video.currentTime, 2);
    assert.equal(video.playCalls, 2);
    assert.deepEqual(states, ['playing', 'paused', 'playing']);
  });

  it('does not start a clip that was never meant to play', async () => {
    const { video, playback, states } = setup({ autoplay: false });
    playback.load('/landing/hype.mp4');
    playback.setPaused(true);
    playback.setPaused(false);
    await flush();
    assert.equal(video.playCalls, 0);
    assert.deepEqual(states, ['paused']);
  });
});

describe('landing playback: replay token', () => {
  it('ignores the token it was created with and repeated tokens', async () => {
    const { video, playback } = setup({ autoplay: false, token: 3 });
    playback.load('/landing/hype.mp4');
    playback.replay(3);
    await flush();
    assert.equal(video.playCalls, 0);
    playback.replay(4);
    playback.replay(4);
    await flush();
    assert.equal(video.playCalls, 1);
  });

  it('only rewinds while paused and plays once the pause is released', async () => {
    const { video, playback, states } = setup();
    playback.load('/landing/hype.mp4');
    playback.setPaused(true);
    video.currentTime = 2.5;
    playback.replay(1);
    assert.equal(video.currentTime, 0);
    assert.equal(video.playCalls, 1);
    playback.setPaused(false);
    await flush();
    assert.equal(video.playCalls, 2);
    assert.deepEqual(states, ['playing', 'paused', 'playing']);
  });
});

describe('landing playback: stale events', () => {
  it('stays silent when the play() of a previous clip is refused late', async () => {
    const { video, playback, states } = setup();
    video.mode = 'defer';
    playback.load('/landing/entdecken.mp4');
    playback.load('/landing/scannen.mp4');
    video.pending[0].reject(Object.assign(new Error('not allowed'), { name: 'NotAllowedError' }));
    await flush();
    assert.deepEqual(states, []);
    video.pending[1].resolve();
    video.startPlaying();
    await flush();
    assert.deepEqual(states, ['playing']);
  });

  it('stays silent when a refused play() is followed by a replay', async () => {
    const { video, playback, states } = setup();
    video.mode = 'defer';
    playback.load('/landing/entdecken.mp4');
    playback.replay(1);
    video.pending[0].reject(Object.assign(new Error('not allowed'), { name: 'NotAllowedError' }));
    await flush();
    assert.deepEqual(states, []);
  });

  it('ignores media events of a source it did not load', async () => {
    const { video, playback, states } = setup();
    playback.load('/landing/entdecken.mp4');
    video.currentSrc = `${BASE}landing/other.mp4`;
    video.finish();
    await flush();
    assert.deepEqual(states, ['playing']);
  });

  it('ignores media events after release', async () => {
    const { video, playback, states } = setup();
    playback.load('/landing/entdecken.mp4');
    playback.setPaused(true);
    playback.release();
    assert.equal(video.src, '');
    video.startPlaying();
    video.finish();
    await flush();
    assert.deepEqual(states, ['playing', 'paused']);
  });

  it('ignores a playing event of a source it did not load', async () => {
    const { video, playback, states } = setup({ autoplay: false });
    playback.load('/landing/entdecken.mp4');
    video.currentSrc = `${BASE}landing/other.mp4`;
    video.startPlaying();
    await flush();
    assert.deepEqual(states, ['paused']);
  });

  it('reports nothing once detached', async () => {
    const { video, playback, states, detach } = setup();
    playback.load('/landing/entdecken.mp4');
    detach();
    video.finish();
    await flush();
    assert.deepEqual(states, ['playing']);
  });
});
