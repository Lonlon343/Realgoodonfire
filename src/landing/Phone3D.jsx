// WebGL phone of the desktop landing: a 3D phone that plays the active
// chapter's clip on its screen. Lazily imported by the landing; the landing
// owns the chapter, the stills and the controls, this component owns the
// video element, the WebGL scene and the playback events.
//
// Rendering is on demand (frameloop "demand"): a frame is drawn only for a new
// video frame, a new still, a pointer move or while the phone still rotates.
//
// Chapter changes stay cheap: the still layer is always mounted (its shader is
// linked once, at mount, and never destroyed), stills are decoded off the main
// thread (ImageBitmap), the static stage (lights, environment, shadow) is a
// module constant that React never re-renders, and the component is memoised,
// so playback reports of the landing do not re-render the canvas.
//
// Props
//   chapter          chapter of CHAPTERS (chapters.js); `rotation: [x, y]`: the
//                    phone turns (damped) to it; `statusBar`: colour of the
//                    strip above the video (default DEFAULT_STATUS_BAR).
//   clipSrc          clip of the active chapter (clipUrl). A new value loads
//                    the clip; it plays from 0 to its end and stops on its last
//                    frame (no loop, no restart).
//   posterSrc        first frame of the clip (posterUrl). Shown on the screen
//                    until the clip has a decoded frame.
//   stillSrc         string | null. When set, the screen shows this image
//                    instead of the video (the landing passes the chapter's end
//                    still for reduced motion before the first play and for
//                    blocked autoplay). Playback is not touched. An ended clip
//                    simply keeps its last frame.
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
//                    Pass a stable function: a new one re-renders the canvas.
//
// Playback states and the stale-event rules: see playback.js (shared with the
// flat fallback FlatPhone.jsx).
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { DEFAULT_STATUS_BAR } from './chapters';
import { createClipVideo, createPlayback } from './playback';

// The display is a status-bar strip (app background, camera hole) above the
// video area; the video area keeps the clip's 720:1558 aspect.
const SCREEN_W = 0.7;
const SCREEN_H = SCREEN_W * (1558 / 720);
const STRIP_H = 0.07;
const DISPLAY_H = SCREEN_H + STRIP_H;
const SCREEN_R = 0.075;
const SCREEN_Y = -STRIP_H / 2; // centre of the video area
const STRIP_Y = SCREEN_H / 2; // centre of the strip (top of the display)
const BODY_W = SCREEN_W + 0.05;
const BODY_H = DISPLAY_H + 0.05;
const DEPTH = 0.085;
const SCREEN_Z = DEPTH / 2 + 0.0008;

// Rounded rectangle with UVs normalized to [0, 1], so a 720:1558 frame fills
// it. rTop and rBottom round the top and bottom corners (0: square).
const roundedRectGeometry = (w, h, rTop, rBottom = rTop) => {
  const shape = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  shape.moveTo(x + rBottom, y);
  shape.lineTo(x + w - rBottom, y);
  if (rBottom) shape.quadraticCurveTo(x + w, y, x + w, y + rBottom);
  shape.lineTo(x + w, y + h - rTop);
  if (rTop) shape.quadraticCurveTo(x + w, y + h, x + w - rTop, y + h);
  shape.lineTo(x + rTop, y + h);
  if (rTop) shape.quadraticCurveTo(x, y + h, x, y + h - rTop);
  shape.lineTo(x, y + rBottom);
  if (rBottom) shape.quadraticCurveTo(x, y, x + rBottom, y);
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

// Placeholder map of the still layer while no still is shown: the layer keeps
// one material (and one linked shader program) for its whole life.
const BLANK_STILL = configureScreenTexture(new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1));
BLANK_STILL.needsUpdate = true;

const createClipMedia = (initialToken) => {
  const video = createClipVideo();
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

// Decodes a still off the main thread (fetch + createImageBitmap) where the
// browser can, so the GPU upload on a chapter change is a plain copy. WebGL
// ignores flipY for an ImageBitmap; the UV transform flips it instead (works
// in every browser, unlike createImageBitmap's imageOrientation option).
// Falls back to TextureLoader (decode during upload) without createImageBitmap.
const loadStill = (src, onLoad) => {
  if (typeof createImageBitmap === 'undefined' || typeof fetch === 'undefined') {
    new THREE.TextureLoader().load(src, (texture) => onLoad(configureScreenTexture(texture)));
    return;
  }
  new THREE.ImageBitmapLoader().load(src, (bitmap) => {
    const texture = configureScreenTexture(new THREE.Texture(bitmap));
    texture.flipY = false;
    texture.repeat.set(1, -1);
    texture.offset.set(0, 1);
    texture.needsUpdate = true;
    // The bitmap's memory is freed with the texture.
    texture.addEventListener('dispose', () => bitmap.close());
    onLoad(texture);
  });
};

// Loads an image texture. Keeps the last loaded texture while a new source
// loads (no black flash); returns null while src is null.
const useImageTexture = (src) => {
  const [entry, setEntry] = useState(null);

  useEffect(() => {
    if (!src) return undefined;
    let cancelled = false;
    loadStill(src, (texture) => {
      if (cancelled) {
        texture.dispose();
        return;
      }
      setEntry({ src, texture });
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

const PhoneScene = ({ rotation, statusBar, reducedMotion, video, videoTexture, showVideo, imageTexture, onContextLost }) => {
  const group = useRef(null);
  const pointer = useRef({ x: 0, y: 0 });
  const invalidate = useThree((s) => s.invalidate);
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  // Display (all corners round) and video area (square top under the strip).
  const displayGeometry = useMemo(() => roundedRectGeometry(SCREEN_W, DISPLAY_H, SCREEN_R), []);
  const screenGeometry = useMemo(() => roundedRectGeometry(SCREEN_W, SCREEN_H, 0, SCREEN_R), []);
  const [rotX, rotY] = rotation;

  useEffect(() => () => {
    displayGeometry.dispose();
    screenGeometry.dispose();
  }, [displayGeometry, screenGeometry]);

  useEffect(() => watchVideoFrames(video, videoTexture, invalidate), [video, videoTexture, invalidate]);

  // Links every shader of the scene once at mount, the hidden still layer
  // included, so the first still shown later does not compile on the spot.
  useEffect(() => {
    gl.compile(scene, camera);
  }, [gl, scene, camera]);

  // A new target rotation starts the damping loop in useFrame; a new strip
  // colour needs one frame.
  useEffect(() => {
    invalidate();
  }, [invalidate, rotX, rotY, reducedMotion, statusBar]);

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
      {/* Display in the chapter's status-bar colour: shows as the strip above the video. */}
      <mesh geometry={displayGeometry} position={[0, 0, SCREEN_Z - 0.0004]}>
        <meshBasicMaterial color={statusBar} toneMapped={false} />
      </mesh>
      <mesh geometry={screenGeometry} position={[0, SCREEN_Y, SCREEN_Z - 0.0002]}>
        <meshBasicMaterial color="#000000" />
      </mesh>
      <mesh geometry={screenGeometry} position={[0, SCREEN_Y, SCREEN_Z]} visible={showVideo}>
        <meshBasicMaterial map={videoTexture} toneMapped={false} />
      </mesh>
      {/* Still layer: always mounted (one shader for its whole life), hidden without a still. */}
      <mesh geometry={screenGeometry} position={[0, SCREEN_Y, SCREEN_Z + 0.0002]} visible={Boolean(imageTexture)}>
        <meshBasicMaterial map={imageTexture ?? BLANK_STILL} toneMapped={false} />
      </mesh>
      {/* Punch-hole camera, centred in the status-bar strip. */}
      <group position={[0, STRIP_Y, DEPTH / 2 + 0.0015]}>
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

// Static stage: module constants keep their identity, so React skips them on
// every re-render and drei's Environment does not re-render its cube map.
const STAGE = (
  <>
    <ambientLight intensity={0.35} />
    <directionalLight position={[2, 3, 4]} intensity={1.2} />
    <Environment resolution={128} frames={1}>
      <Lightformer intensity={2.2} color="#ffffff" position={[0, 3, 2]} scale={[6, 1.5, 1]} />
      <Lightformer intensity={1.6} color="#FF7A66" position={[-3, 0, 1]} rotation-y={Math.PI / 2} scale={[4, 3, 1]} />
      <Lightformer intensity={1.4} color="#14C8D4" position={[3, 0.5, 1]} rotation-y={-Math.PI / 2} scale={[4, 3, 1]} />
    </Environment>
  </>
);
const SHADOWS = (
  <ContactShadows position={[0, -BODY_H / 2 - 0.12, 0]} opacity={0.35} scale={3} blur={2.6} far={1.2} frames={1} />
);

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
      {STAGE}
      <PhoneScene
        rotation={chapter.rotation}
        statusBar={chapter.statusBar ?? DEFAULT_STATUS_BAR}
        reducedMotion={reducedMotion}
        video={video}
        videoTexture={texture}
        showVideo={showVideo}
        imageTexture={image}
        onContextLost={onContextLost}
      />
      {SHADOWS}
    </Canvas>
  );
};

export default memo(Phone3D);
