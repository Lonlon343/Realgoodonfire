// WebGL phone of the desktop landing: a 3D phone that plays the active
// chapter's clip on its screen. Lazily imported by the landing; the landing
// owns the chapter, the stills and the controls, this component owns the
// video element, the WebGL scene and the playback events.
//
// Rendering is on demand (frameloop "demand"): a frame is drawn only for a new
// video frame, a new still, a pointer move or while the phone still rotates.
//
// Props
//   chapter          chapter of CHAPTERS (chapters.js); only `rotation: [x, y]`
//                    is used: the phone turns (damped) to it.
//   clipSrc          clip of the active chapter (clipUrl). A new value loads
//                    the clip; it plays from 0 to its end and stops on its last
//                    frame (no loop, no restart).
//   posterSrc        first frame of the clip (posterUrl). Shown on the screen
//                    until the clip has a decoded frame.
//   stillSrc         string | null. When set, the screen shows this image
//                    instead of the video (the landing passes the poster while
//                    loading and the end still for reduced motion, blocked
//                    autoplay and the stopped state). Playback is not touched.
//   nextClipSrc      string | null. Clip of the next chapter; preloaded by a
//                    detached <video preload="auto"> once the active clip has
//                    its first frame.
//   autoplay         boolean. Read when a clip loads: play it right away.
//   reducedMotion    boolean. No pointer tilt; the rotation jumps to its target.
//   playToken        number. Every change means "play from start" (replay).
//   paused           boolean. Pause control: true pauses the clip, false
//                    resumes it if it was meant to play (autoplay or replay)
//                    and has not ended. It wins over autoplay and playToken: a
//                    replay while paused only rewinds, so the landing clears
//                    `paused` in the same update to replay.
//   onPlaybackChange (state) => void, state 'playing' | 'paused' | 'ended' |
//                    'blocked'. Reported on change only; every new clip reports
//                    its first state again.
//   onContextLost    () => void. The WebGL context was lost (webglcontextlost).
//
// Playback states
//   load clip  -> 'playing'  autoplay and not paused, once the video plays
//              -> 'paused'   not autoplay, or paused
//              -> 'blocked'  play() rejected (autoplay policy, broken source);
//                            an AbortError from a superseded play() is ignored
//   playing    -> 'paused'   paused set to true
//              -> 'ended'    clip reached its end (stays on the last frame)
//   paused     -> 'playing'  paused set to false, clip meant to play, not ended
//   any        -> 'playing'  playToken changed and not paused (rewinds to 0;
//                            from a user gesture this also lifts 'blocked')
//   any        -> 'paused'   playToken changed while paused (rewound to 0)
import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

const SCREEN_W = 0.7;
const SCREEN_H = SCREEN_W * (1558 / 720);
const BODY_W = SCREEN_W + 0.05;
const BODY_H = SCREEN_H + 0.05;
const DEPTH = 0.085;
const SCREEN_Z = DEPTH / 2 + 0.0008;

// Rounded rectangle with UVs normalized to [0, 1], so a 720:1558 frame fills it.
const roundedRectGeometry = (w, h, r) => {
  const shape = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r);
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  const geometry = new THREE.ShapeGeometry(shape, 12);
  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < pos.count; i += 1) {
    uv.setXY(i, (pos.getX(i) - x) / w, (pos.getY(i) - y) / h);
  }
  return geometry;
};

// Stills are sampled like the video (no mipmaps), so a still and the video
// frame it stands for look the same when the screen switches between them.
const configureScreenTexture = (texture) => {
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  return texture;
};

// Playback of the one video element: plain JS, driven by the component's
// effects, reports through onChange. See "Playback states" above.
const createPlayback = (video, initialToken) => {
  let autoplay = false;
  let paused = false;
  let want = false; // the clip is meant to play: autoplay or replay, until it ends or is blocked
  let generation = 0; // bumps on every load/replay/release: stale play() results stay silent
  let token = initialToken;
  let last = null;
  let onChange = null;

  const emit = (state) => {
    if (state === last) return;
    last = state;
    onChange?.(state);
  };

  const start = () => {
    const current = generation;
    const promise = video.play();
    promise?.catch?.((error) => {
      if (current !== generation || error?.name === 'AbortError') return;
      want = false;
      emit('blocked');
    });
  };

  const onPlaying = () => emit('playing');
  // At the clip end, 'pause' fires right before 'ended'; 'ended' reports it.
  const onPause = () => {
    if (!video.ended) emit('paused');
  };
  const onEnded = () => {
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

const createClipMedia = (initialToken) => {
  const video = document.createElement('video');
  video.muted = true;
  video.setAttribute('muted', '');
  video.playsInline = true;
  video.setAttribute('playsinline', '');
  video.preload = 'auto';
  video.crossOrigin = 'anonymous';
  const texture = configureScreenTexture(new THREE.VideoTexture(video));
  return { video, texture, playback: createPlayback(video, initialToken) };
};

// Marks the video texture dirty and asks for a render on every new video
// frame, after loading the first frame and after a seek. requestVideoFrameCallback
// where available, else a 30 fps poll while playing.
const watchVideoFrames = (video, texture, invalidate) => {
  const refresh = () => {
    texture.needsUpdate = true;
    invalidate();
  };
  video.addEventListener('loadeddata', refresh);
  video.addEventListener('seeked', refresh);
  const removeListeners = () => {
    video.removeEventListener('loadeddata', refresh);
    video.removeEventListener('seeked', refresh);
  };

  if ('requestVideoFrameCallback' in video) {
    let handle = 0;
    const tick = () => {
      refresh();
      handle = video.requestVideoFrameCallback(tick);
    };
    handle = video.requestVideoFrameCallback(tick);
    return () => {
      video.cancelVideoFrameCallback(handle);
      removeListeners();
    };
  }

  const id = setInterval(() => {
    if (!video.paused && video.readyState >= video.HAVE_CURRENT_DATA) refresh();
  }, 1000 / 30);
  return () => {
    clearInterval(id);
    removeListeners();
  };
};

// Loads an image texture. Keeps the last loaded texture while a new source
// loads (no black flash); returns null while src is null.
const useImageTexture = (src) => {
  const [entry, setEntry] = useState(null);

  useEffect(() => {
    if (!src) return undefined;
    let cancelled = false;
    new THREE.TextureLoader().load(src, (texture) => {
      if (cancelled) {
        texture.dispose();
        return;
      }
      setEntry({ src, texture: configureScreenTexture(texture) });
    });
    return () => {
      cancelled = true;
    };
  }, [src]);

  // A replaced texture (and the last one on unmount) frees its GPU memory.
  useEffect(() => {
    const texture = entry?.texture;
    return () => texture?.dispose();
  }, [entry]);

  return src ? entry : null;
};

// What the screen shows. Fresh images and frames win; while the new chapter
// has neither, the previous content stays (the last video frame stays in the
// video texture until the new clip uploads one).
const pickScreen = ({ stillSrc, still, hasFrame, hadFrame, posterSrc, poster }) => {
  if (still && still.src === stillSrc) return { showVideo: false, image: still.texture };
  if (hasFrame) return { showVideo: true, image: null };
  if (poster && poster.src === posterSrc) return { showVideo: false, image: poster.texture };
  if (still) return { showVideo: false, image: still.texture };
  if (hadFrame) return { showVideo: true, image: null };
  return { showVideo: false, image: poster?.texture ?? null };
};

const PhoneScene = ({ rotation, reducedMotion, video, videoTexture, showVideo, imageTexture, onContextLost }) => {
  const group = useRef(null);
  const pointer = useRef({ x: 0, y: 0 });
  const invalidate = useThree((s) => s.invalidate);
  const gl = useThree((s) => s.gl);
  const screenGeometry = useMemo(() => roundedRectGeometry(SCREEN_W, SCREEN_H, 0.075), []);
  const [rotX, rotY] = rotation;

  useEffect(() => () => screenGeometry.dispose(), [screenGeometry]);

  useEffect(() => watchVideoFrames(video, videoTexture, invalidate), [video, videoTexture, invalidate]);

  // A new target rotation starts the damping loop in useFrame.
  useEffect(() => {
    invalidate();
  }, [invalidate, rotX, rotY, reducedMotion]);

  useEffect(() => {
    if (reducedMotion) return undefined;
    const onMove = (event) => {
      pointer.current.x = (event.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (event.clientY / window.innerHeight) * 2 - 1;
      invalidate();
    };
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, [invalidate, reducedMotion]);

  const onContextLostRef = useRef(onContextLost);
  useEffect(() => {
    onContextLostRef.current = onContextLost;
  });
  useEffect(() => {
    const canvas = gl.domElement;
    const onLost = () => onContextLostRef.current?.();
    canvas.addEventListener('webglcontextlost', onLost);
    return () => canvas.removeEventListener('webglcontextlost', onLost);
  }, [gl]);

  useFrame((state, delta) => {
    const g = group.current;
    if (!g) return;
    const targetX = rotX + (reducedMotion ? 0 : pointer.current.y * 0.08);
    const targetY = rotY + (reducedMotion ? 0 : pointer.current.x * 0.12);
    const lambda = reducedMotion ? 1000 : 4;
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, targetX, lambda, delta);
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, targetY, lambda, delta);
    const moving = Math.abs(g.rotation.x - targetX) > 0.0005 || Math.abs(g.rotation.y - targetY) > 0.0005;
    if (moving) state.invalidate();
  });

  return (
    <group ref={group}>
      <RoundedBox args={[BODY_W, BODY_H, DEPTH]} radius={0.1} smoothness={6} bevelSegments={6}>
        <meshPhysicalMaterial color="#1b1b1f" metalness={0.75} roughness={0.28} clearcoat={1} clearcoatRoughness={0.15} />
      </RoundedBox>
      {/* Screen: black base, video and still as separate layers (one material per texture kind). */}
      <mesh geometry={screenGeometry} position={[0, 0, SCREEN_Z - 0.0002]}>
        <meshBasicMaterial color="#000000" />
      </mesh>
      <mesh geometry={screenGeometry} position={[0, 0, SCREEN_Z]} visible={showVideo}>
        <meshBasicMaterial map={videoTexture} toneMapped={false} />
      </mesh>
      {imageTexture && (
        <mesh geometry={screenGeometry} position={[0, 0, SCREEN_Z + 0.0002]}>
          <meshBasicMaterial map={imageTexture} toneMapped={false} />
        </mesh>
      )}
      {/* Punch-hole camera. */}
      <group position={[0, SCREEN_H / 2 - 0.05, DEPTH / 2 + 0.0015]}>
        <mesh>
          <circleGeometry args={[0.021, 40]} />
          <meshBasicMaterial color="#030303" />
        </mesh>
        <mesh position={[0, 0, 0.0004]}>
          <ringGeometry args={[0.009, 0.013, 40]} />
          <meshBasicMaterial color="#1d2633" />
        </mesh>
        <mesh position={[0.005, 0.005, 0.0006]}>
          <circleGeometry args={[0.0028, 16]} />
          <meshBasicMaterial color="#5b6b80" />
        </mesh>
      </group>
      {[0.32, 0.18].map((y) => (
        <RoundedBox key={y} args={[0.012, 0.1, 0.03]} radius={0.005} position={[-BODY_W / 2 - 0.004, y, 0]}>
          <meshPhysicalMaterial color="#2a2a30" metalness={0.8} roughness={0.3} />
        </RoundedBox>
      ))}
      <RoundedBox args={[0.012, 0.16, 0.03]} radius={0.005} position={[BODY_W / 2 + 0.004, 0.25, 0]}>
        <meshPhysicalMaterial color="#2a2a30" metalness={0.8} roughness={0.3} />
      </RoundedBox>
    </group>
  );
};

const Phone3D = ({
  chapter,
  clipSrc,
  posterSrc,
  stillSrc = null,
  nextClipSrc = null,
  autoplay,
  reducedMotion,
  playToken = 0,
  paused = false,
  onPlaybackChange,
  onContextLost,
}) => {
  const [{ video, texture, playback }] = useState(() => createClipMedia(playToken));
  // First decoded frame of the active clip; reset during render on a clip change.
  const [frame, setFrame] = useState({ clip: clipSrc, ready: false });
  const [hadFrame, setHadFrame] = useState(false);
  if (frame.clip !== clipSrc) setFrame({ clip: clipSrc, ready: false });
  const hasFrame = frame.clip === clipSrc && frame.ready;

  const poster = useImageTexture(posterSrc);
  const still = useImageTexture(stillSrc);

  // Order matters: listener, autoplay and pause are set before a clip loads.
  useEffect(() => playback.attach(), [playback]);

  useEffect(() => {
    playback.setListener(onPlaybackChange);
  }, [playback, onPlaybackChange]);

  useEffect(() => {
    playback.setAutoplay(autoplay);
  }, [playback, autoplay]);

  useEffect(() => {
    playback.setPaused(paused);
  }, [playback, paused]);

  useEffect(() => {
    if (!clipSrc) return undefined;
    const onLoaded = () => {
      setFrame({ clip: clipSrc, ready: true });
      setHadFrame(true);
    };
    video.addEventListener('loadeddata', onLoaded);
    playback.load(clipSrc);
    return () => video.removeEventListener('loadeddata', onLoaded);
  }, [video, playback, clipSrc]);

  useEffect(() => {
    playback.replay(playToken);
  }, [playback, playToken]);

  // Preload the next clip once the active one shows its first frame, so it
  // does not compete with it for bandwidth. Best effort: the browser reuses
  // the bytes through its HTTP cache when the clip becomes active.
  useEffect(() => {
    if (!hasFrame || !nextClipSrc || nextClipSrc === clipSrc) return undefined;
    const preload = document.createElement('video');
    preload.muted = true;
    preload.preload = 'auto';
    preload.src = nextClipSrc;
    preload.load();
    return () => {
      preload.removeAttribute('src');
      preload.load();
    };
  }, [hasFrame, nextClipSrc, clipSrc]);

  useEffect(() => () => {
    playback.release();
    texture.dispose();
  }, [playback, texture]);

  const { showVideo, image } = pickScreen({ stillSrc, still, hasFrame, hadFrame, posterSrc, poster });

  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 3.1], fov: 35 }}
      gl={{ antialias: true, powerPreference: 'low-power', alpha: true }}
    >
      <ambientLight intensity={0.35} />
      <directionalLight position={[2, 3, 4]} intensity={1.2} />
      <Environment resolution={128} frames={1}>
        <Lightformer intensity={2.2} color="#ffffff" position={[0, 3, 2]} scale={[6, 1.5, 1]} />
        <Lightformer intensity={1.6} color="#FF7A66" position={[-3, 0, 1]} rotation-y={Math.PI / 2} scale={[4, 3, 1]} />
        <Lightformer intensity={1.4} color="#14C8D4" position={[3, 0.5, 1]} rotation-y={-Math.PI / 2} scale={[4, 3, 1]} />
      </Environment>
      <PhoneScene
        rotation={chapter.rotation}
        reducedMotion={reducedMotion}
        video={video}
        videoTexture={texture}
        showVideo={showVideo}
        imageTexture={image}
        onContextLost={onContextLost}
      />
      <ContactShadows position={[0, -BODY_H / 2 - 0.12, 0]} opacity={0.35} scale={3} blur={2.6} far={1.2} frames={1} />
    </Canvas>
  );
};

export default Phone3D;
