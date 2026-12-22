import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { DatenschutzModal } from '../components/DatenschutzModal';
import { CHAPTERS, clipUrl, endStillUrl, posterUrl } from '../landing/chapters';
import {
  applyWheel,
  clampIndex,
  createWheelState,
  keyDirection,
  swipeDirection,
} from '../landing/chapterStepper';
import FlatPhone from '../landing/FlatPhone';

// Desktop landing: a non-scrolling tour of five chapters around a phone that
// plays each chapter's clip. Wheel/touchpad, touch swipe, keys and the dots
// step through the chapters. The WebGL phone (three.js) loads lazily; without
// WebGL, or after a lost context, a flat CSS phone with a <video> stands in.
const Phone3D = lazy(() => import('../landing/Phone3D'));

const hasWebGL = () => {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
};

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

const reducedMotionAtStart = () => window.matchMedia?.(REDUCED_MOTION_QUERY).matches ?? false;

const usePrefersReducedMotion = () => {
  const [reduced, setReduced] = useState(reducedMotionAtStart);

  useEffect(() => {
    const query = window.matchMedia?.(REDUCED_MOTION_QUERY);
    if (!query) return undefined;
    const onChange = (event) => setReduced(event.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  return reduced;
};

// Wheel deltas in pixels (Firefox may report lines or pages).
const wheelPixels = (event) => {
  if (event.deltaMode === 1) return event.deltaY * 16;
  if (event.deltaMode === 2) return event.deltaY * window.innerHeight;
  return event.deltaY;
};

// Keys stay with form fields and editable content; Space stays with a focused
// button or link, so it activates them instead of stepping.
const keepsKey = (target, key) => {
  if (!(target instanceof Element)) return false;
  if (target.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]')) return true;
  return key === ' ' && Boolean(target.closest('button, a[href], [role="button"]'));
};

const CONTROL = {
  playing: { label: 'Pause', Icon: Pause },
  paused: { label: 'Abspielen', Icon: Play },
  ended: { label: 'Nochmal abspielen', Icon: RotateCcw },
  blocked: { label: 'Abspielen', Icon: Play },
};

const HEADLINE_FONT = { fontFamily: 'Poppins, sans-serif' };

export const DesktopLandingView = () => {
  const [legalOpen, setLegalOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [webgl] = useState(hasWebGL);
  const [contextLost, setContextLost] = useState(false);
  const reducedMotion = usePrefersReducedMotion();

  // Playback of the phone, tagged with the chapter whose clip it belongs to:
  // reset to the new clip's start state on every chapter change, and a late
  // report of the previous clip (old key) is ignored.
  const [playback, setPlayback] = useState(() => ({
    key: CHAPTERS[0].key,
    state: reducedMotionAtStart() ? 'paused' : 'playing',
  }));
  const [paused, setPaused] = useState(false);
  const [playToken, setPlayToken] = useState(0);
  // Reduced motion: the chapter shows its end still until the user presses play.
  const [userStarted, setUserStarted] = useState(false);

  const wheelState = useRef(createWheelState());
  const touchStartY = useRef(null);

  const goTo = useCallback((next) => {
    const target = clampIndex(next, CHAPTERS.length);
    if (target === index) return;
    setIndex(target);
    setPlayback({ key: CHAPTERS[target].key, state: reducedMotion ? 'paused' : 'playing' });
    setPaused(false);
    setUserStarted(false);
  }, [index, reducedMotion]);

  useEffect(() => {
    if (legalOpen) return undefined;

    const onWheel = (event) => {
      if (event.ctrlKey) return; // pinch zoom on touchpads
      event.preventDefault();
      const { state, direction } = applyWheel(wheelState.current, wheelPixels(event), performance.now());
      wheelState.current = state;
      if (direction) goTo(index + direction);
    };
    const onKey = (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const direction = keyDirection(event.key);
      if (!direction || keepsKey(event.target, event.key)) return;
      event.preventDefault();
      goTo(index + direction);
    };
    const onTouchStart = (event) => {
      touchStartY.current = event.touches[0]?.clientY ?? null;
    };
    const onTouchEnd = (event) => {
      const startY = touchStartY.current;
      touchStartY.current = null;
      const endY = event.changedTouches[0]?.clientY;
      if (startY === null || endY === undefined) return;
      const direction = swipeDirection(startY, endY);
      if (direction) goTo(index + direction);
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKey);
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [legalOpen, goTo, index]);

  const chapter = CHAPTERS[index];
  const next = CHAPTERS[index + 1];
  const autoplay = !reducedMotion;
  const state = playback.key === chapter.key ? playback.state : (autoplay ? 'playing' : 'paused');
  const control = CONTROL[state];
  const ControlIcon = control.Icon;
  const showEndStill = state === 'blocked' || (reducedMotion && !userStarted);

  const chapterKey = chapter.key;
  const onPlaybackChange = useCallback((next) => setPlayback({ key: chapterKey, state: next }), [chapterKey]);

  const onControl = () => {
    if (state === 'playing') {
      setPaused(true);
    } else if (state === 'paused' && paused) {
      setPaused(false);
    } else {
      // Not started yet (reduced motion), blocked or ended: play from start.
      setPlayToken((token) => token + 1);
      setPaused(false);
      setUserStarted(true);
    }
  };

  const phoneProps = {
    clipSrc: clipUrl(chapter.key),
    posterSrc: posterUrl(chapter.key),
    stillSrc: showEndStill ? endStillUrl(chapter.key) : null,
    autoplay,
    paused,
    playToken,
    onPlaybackChange,
  };

  return (
    <div className="h-dvh w-full overflow-hidden bg-brand-fade bg-[#FDFDFD] text-slate-900 flex flex-col">
      <main className="flex-1 min-h-0 w-full max-w-7xl mx-auto px-6 pt-6 lg:pt-0 lg:px-12 flex flex-col gap-2 lg:grid lg:grid-cols-2 lg:gap-12 lg:items-center">

        {/* Text column. Below lg its two blocks join the page column (contents) around the phone. */}
        <div className="contents lg:flex lg:flex-col lg:justify-center">
          <div className="order-1">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-accent-strong">RealGood</p>
            <h1 className="mt-2 text-3xl xl:text-[2.625rem] font-bold leading-[1.1] tracking-tight" style={HEADLINE_FONT}>
              Finde die besten <span className="text-brand-strong">Supermarkt-Alternativen</span>
            </h1>
            <p className="mt-3 text-base text-slate-600 max-w-md">
              Scanne, bewerte und entdecke ehrliche Produkt-Empfehlungen aus der Community
            </p>

            <div
              id="landing-chapter"
              role="tabpanel"
              aria-live="polite"
              className="mt-4 lg:mt-10 min-h-[92px] lg:min-h-[140px]"
            >
              <div key={chapter.key} className={reducedMotion ? undefined : 'animate-slide-up'}>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-strong">
                  {String(index + 1).padStart(2, '0')} · {chapter.eyebrow}
                </p>
                <h2 className="mt-2 text-2xl xl:text-3xl font-bold" style={HEADLINE_FONT}>{chapter.title}</h2>
                <p className="mt-2 text-base xl:text-lg text-slate-600 max-w-md">{chapter.text}</p>
              </div>
            </div>
          </div>

          <div className="order-3 pb-4 lg:pb-0 flex items-center justify-between gap-6 lg:flex-col lg:items-start lg:justify-start">
            <div className="flex items-center gap-2 lg:mt-4">
              <div className="flex items-center gap-2" role="tablist" aria-label="Kapitel">
                {CHAPTERS.map((item, i) => (
                  <button
                    key={item.key}
                    type="button"
                    role="tab"
                    aria-selected={i === index}
                    aria-controls="landing-chapter"
                    aria-label={item.eyebrow}
                    onClick={() => goTo(i)}
                    className={`h-2 rounded-full transition-all duration-300 ${i === index ? 'w-8 bg-accent shadow-[0_0_10px_rgba(20,200,212,0.7)]' : 'w-2 bg-slate-300 hover:bg-slate-400'}`}
                  />
                ))}
              </div>
              <span className="ml-3 text-xs text-slate-500">Scrollen zum Weiterblättern</span>
            </div>

            <div className="flex items-center gap-3 lg:gap-4 lg:mt-8">
              <p className="text-xs lg:text-sm text-slate-600 max-w-[140px] lg:max-w-[160px] leading-snug text-right lg:text-left lg:order-2">
                Scanne den Code mit dem Handy und probiere es aus!
              </p>
              <div className="w-20 h-20 lg:w-24 lg:h-24 shrink-0 bg-white rounded-xl shadow-lg ring-1 ring-accent-muted p-1.5 lg:p-2 lg:order-1">
                <img src="/Realgood%20AppQR.png" alt="QR-Code zur RealGood App" className="w-full h-full object-contain" />
              </div>
            </div>
          </div>
        </div>

        {/* Phone column with its playback control. */}
        <div className="order-2 flex-1 min-h-0 lg:h-full lg:py-8 flex flex-col items-center justify-center lg:gap-3">
          <div
            role="img"
            aria-label={`App-Vorschau: ${chapter.title}`}
            className="flex-1 min-h-[200px] w-full max-w-[520px] flex items-center justify-center"
          >
            {webgl && !contextLost ? (
              <Suspense fallback={<FlatPhone posterSrc={posterUrl(chapter.key)} statusBar={chapter.statusBar} />}>
                <Phone3D
                  {...phoneProps}
                  chapter={chapter}
                  nextClipSrc={next ? clipUrl(next.key) : null}
                  reducedMotion={reducedMotion}
                  onContextLost={() => setContextLost(true)}
                />
              </Suspense>
            ) : (
              <FlatPhone {...phoneProps} statusBar={chapter.statusBar} />
            )}
          </div>

          <button
            type="button"
            onClick={onControl}
            aria-label={control.label}
            title={control.label}
            className="relative -mt-5 lg:mt-0 shrink-0 h-11 w-11 rounded-full bg-white ring-1 ring-accent-muted shadow-sm flex items-center justify-center text-accent-strong hover:bg-accent-soft transition"
          >
            <ControlIcon className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </main>

      <footer className="w-full py-3 px-6 lg:px-12 flex items-center justify-between text-xs text-slate-600 border-t border-brand-muted">
        <span>© {new Date().getFullYear()} RealGood</span>
        <div className="flex items-center gap-6">
          <button type="button" onClick={() => setLegalOpen(true)} className="hover:text-brand-deep transition">Impressum</button>
          <button type="button" onClick={() => setLegalOpen(true)} className="hover:text-brand-deep transition">Datenschutz</button>
        </div>
      </footer>

      <DatenschutzModal isOpen={legalOpen} onClose={() => setLegalOpen(false)} />
    </div>
  );
};
