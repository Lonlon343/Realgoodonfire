// Playback of the landing's clip <video>: one state machine shared by the
// WebGL phone (Phone3D) and its flat fallback (FlatPhone). Plain JS, driven by
// the component's effects, reports through the listener. No React, no three.
//
// Inputs (set by the component before a clip loads)
//   setListener(fn)   fn(state), state 'playing' | 'paused' | 'ended' | 'blocked';
//                     reported on change only; every new clip reports its first
//                     state again.
//   setAutoplay(bool) read when a clip loads: play it right away.
//   setPaused(bool)   pause control: true pauses the clip, false resumes it if
//                     it was meant to play (autoplay or replay) and has not
//                     ended. It wins over autoplay and replay: a replay while
//                     paused only rewinds, so the landing clears `paused` in the
//                     same update to replay.
//   load(src)         loads a clip; it plays from 0 to its end and stops on its
//                     last frame (no loop, no restart).
//   replay(token)     every new token means "play from start".
//   release()         stops and unloads (unmount).
//
// Playback states
//   load clip  -> 'playing'  autoplay and not paused, once the video plays
//              -> 'paused'   not autoplay, or paused
//              -> 'blocked'  play() rejected (autoplay policy, broken source);
//                            an AbortError from a superseded play() is ignored
//   playing    -> 'paused'   paused set to true
//              -> 'ended'    clip reached its end (stays on the last frame)
//   paused     -> 'playing'  paused set to false, clip meant to play, not ended
//   any        -> 'playing'  replay token changed and not paused (rewinds to 0;
//                            from a user gesture this also lifts 'blocked')
//   any        -> 'paused'   replay token changed while paused (rewound to 0)
//
// Stale events: a load, replay or release bumps a generation, so a play()
// rejection of an earlier clip stays silent; media events are only reported
// while the element still holds the clip of the latest load.

// A muted, inline, preloading <video> for a clip (autoplay-policy safe).
export const createClipVideo = () => {
  const video = document.createElement('video');
  video.muted = true;
  video.setAttribute('muted', '');
  video.playsInline = true;
  video.setAttribute('playsinline', '');
  video.preload = 'auto';
  return video;
};

export const createPlayback = (video, initialToken) => {
  let autoplay = false;
  let paused = false;
  let want = false; // the clip is meant to play: autoplay or replay, until it ends or is blocked
  let generation = 0; // bumps on every load/replay/release: stale play() results stay silent
  let loadedSrc = null; // video.src (absolute) of the latest load
  let token = initialToken;
  let last = null;
  let onChange = null;

  const emit = (state) => {
    if (state === last) return;
    last = state;
    onChange?.(state);
  };

  const current = () => loadedSrc !== null && video.src === loadedSrc;

  const start = () => {
    const startedIn = generation;
    const promise = video.play();
    promise?.catch?.((error) => {
      if (startedIn !== generation || error?.name === 'AbortError') return;
      want = false;
      emit('blocked');
    });
  };

  const onPlaying = () => {
    if (current()) emit('playing');
  };
  // At the clip end, 'pause' fires right before 'ended'; 'ended' reports it.
  const onPause = () => {
    if (current() && !video.ended) emit('paused');
  };
  const onEnded = () => {
    if (!current()) return;
    want = false;
    emit('ended');
  };

  return {
    setListener(listener) {
      onChange = listener;
    },
    setAutoplay(value) {
      autoplay = Boolean(value);
    },
    setPaused(value) {
      paused = Boolean(value);
      if (paused) {
        if (!video.paused) video.pause();
      } else if (want && video.paused && !video.ended) {
        start();
      }
    },
    load(src) {
      generation += 1;
      last = null;
      want = autoplay;
      video.src = src;
      loadedSrc = video.src;
      video.load();
      if (want && !paused) start();
      else emit('paused');
    },
    replay(nextToken) {
      if (nextToken === token) return;
      token = nextToken;
      generation += 1;
      want = true;
      video.currentTime = 0;
      if (paused) emit('paused');
      else start();
    },
    release() {
      generation += 1;
      loadedSrc = null;
      want = false;
      video.pause();
      video.removeAttribute('src');
      video.load();
    },
    attach() {
      video.addEventListener('playing', onPlaying);
      video.addEventListener('pause', onPause);
      video.addEventListener('ended', onEnded);
      return () => {
        video.removeEventListener('playing', onPlaying);
        video.removeEventListener('pause', onPause);
        video.removeEventListener('ended', onEnded);
      };
    },
  };
};
