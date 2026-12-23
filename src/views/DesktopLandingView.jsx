import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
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
import { PhoneErrorBoundary } from '../landing/PhoneErrorBoundary';

// Desktop landing: a tour of five chapters around a phone that plays each
// chapter's clip. Wheel/touchpad, touch swipe, keys and the dots step through
// the chapters. The WebGL phone (three.js) loads lazily; without WebGL 2, after
// a lost context or when the 3D chunk fails, a flat CSS phone with a <video>
// stands in.
//
// The page does not scroll while it fits the window: then wheel and swipe step
// the chapters. Low windows get a compact layout (`short:` variant, index.css);
// only when even that does not fit (e.g. 200 % zoom) the page scrolls like a
// normal page as a last resort, wheel and swipe scroll it, and the arrow keys
// and dots still step the chapters.
const Phone3D = lazy(() => import('../landing/Phone3D'));

// three.js renders with WebGL 2 only; the probe context is released at once.
const hasWebGL = () => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(gl);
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

// Browsers must not rubber-band or pull-to-refresh the landing (iPad).
const useNoOverscroll = () => {
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.style.overscrollBehavior;
    root.style.overscrollBehavior = 'none';
    return () => {
      root.style.overscrollBehavior = previous;
    };
  }, []);
};

// True while the page content is taller than the window (scroll fallback).
const useOverflowing = (scrollRef, contentRef) => {
  const [overflowing, setOverflowing] = useState(false);

  useLayoutEffect(() => {
    const root = scrollRef.current;
    const content = contentRef.current;
    const observer = new ResizeObserver(() => setOverflowing(root.scrollHeight > root.clientHeight + 1));
    observer.observe(root);
    observer.observe(content);
    return () => observer.disconnect();
  }, [scrollRef, contentRef]);

  return overflowing;
};

const TAB_KEYS = { ArrowRight: 1, ArrowLeft: -1 };

export const DesktopLandingView = () => {
  const [legalOpen, setLegalOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [webgl] = useState(hasWebGL);
  const [contextLost, setContextLost] = useState(false);
  const reducedMotion = usePrefersReducedMotion();
  const scrollRef = useRef(null);
  const contentRef = useRef(null);
  const tabRefs = useRef([]);
  const overflowing = useOverflowing(scrollRef, contentRef);
  useNoOverscroll();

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
  // The clip of this chapter has played (reported 'playing') since it loaded.
  const started = useRef(false);

  const wheelState = useRef(createWheelState());
  const touchStartY = useRef(null);

  const goTo = useCallback((next) => {
    const target = clampIndex(next, CHAPTERS.length);
    if (target === index) return;
    setIndex(target);
    setPlayback({ key: CHAPTERS[target].key, state: reducedMotion ? 'paused' : 'playing' });
    setPaused(false);
    setUserStarted(false);
    started.current = false;
  }, [index, reducedMotion]);

  useEffect(() => {
    if (legalOpen) return undefined;

    // While the page scrolls (content taller than the window), wheel, swipe,
    // Space and PageUp/PageDown scroll it; the arrow keys still step.
    const onWheel = (event) => {
      if (event.ctrlKey) return; // pinch zoom on touchpads
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return; // back/forward swipe
      if (overflowing) return;
      event.preventDefault();
      const { state, direction } = applyWheel(wheelState.current, wheelPixels(event), performance.now());
      wheelState.current = state;
      if (direction) goTo(index + direction);
    };
    const onKey = (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const direction = keyDirection(event.key, event.shiftKey);
      if (!direction || keepsKey(event.target, event.key)) return;
      if (overflowing && !event.key.startsWith('Arrow')) return;
      event.preventDefault();
      if (event.repeat) return; // a held key steps once
      goTo(index + direction);
    };
    const onTouchStart = (event) => {
      // A second finger (pinch) cancels the swipe.
      touchStartY.current = event.touches.length === 1 ? event.touches[0].clientY : null;
    };
    const onTouchEnd = (event) => {
      const startY = touchStartY.current;
      touchStartY.current = null;
      const endY = event.changedTouches[0]?.clientY;
      if (overflowing || startY === null || endY === undefined) return;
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
  }, [legalOpen, goTo, index, overflowing]);

  const chapter = CHAPTERS[index];
  const next = CHAPTERS[index + 1];
  const autoplay = !reducedMotion;
  const state = playback.key === chapter.key ? playback.state : (autoplay ? 'playing' : 'paused');
  const control = CONTROL[state];
  const ControlIcon = control.Icon;
  const showEndStill = state === 'blocked' || (reducedMotion && !userStarted);

  // Once the clip has played, the pause flag follows the media: a pause or
  // resume from outside (tab suspended, system media controls) keeps the
  // button meaning "resume" instead of "play from start".
  const chapterKey = chapter.key;
  const onPlaybackChange = useCallback((next) => {
    setPlayback({ key: chapterKey, state: next });
    if (next === 'playing') {
      started.current = true;
      setPaused(false);
    } else if (next === 'paused' && started.current) {
      setPaused(true);
    }
  }, [chapterKey]);
  const onContextLost = useCallback(() => setContextLost(true), []);

  const onTabKey = (event) => {
    const direction = TAB_KEYS[event.key];
    if (!direction) return;
    event.preventDefault();
    const target = clampIndex(index + direction, CHAPTERS.length);
    goTo(target);
    tabRefs.current[target]?.focus();
  };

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
      started.current = false;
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

  const flatPhone = <FlatPhone {...phoneProps} statusBar={chapter.statusBar} />;

  return (
    <div ref={scrollRef} className="h-dvh w-full overflow-x-hidden overflow-y-auto overscroll-none bg-page text-slate-900">
      <div ref={contentRef} className="min-h-full flex flex-col bg-brand-fade">
        {/* One column below lg (DOM order = visual order); from lg a grid: text and
            controls centred as a group on the left, the phone over the full height on the right. */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-6 pt-6 short:pt-3 lg:pt-0 lg:px-12 flex flex-col gap-2 lg:grid lg:grid-cols-2 lg:grid-rows-[1fr_auto_auto_1fr] lg:gap-x-12 lg:gap-y-0">

          <div className="lg:col-start-1 lg:row-start-2">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-accent-deep">RealGood</p>
            <h1 className="mt-2 text-3xl xl:text-[2.625rem] font-bold leading-[1.1] tracking-tight" style={HEADLINE_FONT}>
              Finde die besten <span className="text-brand-strong">Supermarkt-Alternativen</span>
            </h1>
            <p className="mt-3 text-base text-slate-600 max-w-md short:hidden">
              Scanne, bewerte und entdecke ehrliche Produkt-Empfehlungen aus der Community
            </p>

            <div
              id="landing-chapter"
              role="tabpanel"
              aria-live="polite"
              className="mt-4 lg:mt-10 short:lg:mt-5 min-h-[92px] lg:min-h-[140px] short:lg:min-h-[112px]"
            >
              <div key={chapter.key} className={reducedMotion ? undefined : 'animate-slide-up'}>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-deep">
                  {String(index + 1).padStart(2, '0')} · {chapter.eyebrow}
                </p>
                <h2 className="mt-2 text-2xl xl:text-3xl font-bold" style={HEADLINE_FONT}>{chapter.title}</h2>
                <p className="mt-2 text-base xl:text-lg text-slate-600 max-w-md">{chapter.text}</p>
              </div>
            </div>
          </div>

          {/* Phone with its playback control. */}
          <div className="flex-1 lg:col-start-2 lg:row-start-1 lg:row-span-4 lg:py-8 short:lg:py-4 flex flex-col items-center justify-center lg:gap-3">
            {/* The page column has no fixed height (scroll fallback), so the phone is
                placed absolutely: canvas and flat phone get a definite 100 % height. */}
            <div
              role="img"
              aria-label={`App-Vorschau: ${chapter.title}`}
              className="relative flex-1 min-h-[200px] w-full max-w-[520px]"
            >
              <div className="absolute inset-0 flex items-center justify-center">
                {webgl && !contextLost ? (
                  <PhoneErrorBoundary fallback={flatPhone}>
                    <Suspense fallback={<FlatPhone posterSrc={posterUrl(chapter.key)} statusBar={chapter.statusBar} />}>
                      <Phone3D
                        {...phoneProps}
                        chapter={chapter}
                        nextClipSrc={next ? clipUrl(next.key) : null}
                        reducedMotion={reducedMotion}
                        onContextLost={onContextLost}
                      />
                    </Suspense>
                  </PhoneErrorBoundary>
                ) : flatPhone}
              </div>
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

          {/* Chapter dots and QR code. */}
          <div className="pb-4 lg:pb-0 lg:col-start-1 lg:row-start-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 lg:flex-col lg:flex-nowrap lg:items-start lg:justify-start">
            <div className="flex items-center gap-2 lg:mt-3">
              {/* 24 px hit areas; -my-2 keeps the row as low as the visible dots. */}
              <div className="flex items-center -my-2" role="tablist" aria-label="Kapitel" onKeyDown={onTabKey}>
                {CHAPTERS.map((item, i) => (
                  <button
                    key={item.key}
                    ref={(element) => { tabRefs.current[i] = element; }}
                    type="button"
                    role="tab"
                    aria-selected={i === index}
                    aria-controls="landing-chapter"
                    aria-label={item.eyebrow}
                    tabIndex={i === index ? 0 : -1}
                    onClick={() => goTo(i)}
                    className="group h-6 min-w-6 px-1 flex items-center justify-center rounded-full"
                  >
                    <span
                      aria-hidden="true"
                      className={`block h-2 rounded-full transition-all duration-300 ${i === index ? 'w-8 bg-accent shadow-[0_0_10px_color-mix(in_srgb,var(--color-accent)_70%,transparent)]' : 'w-2 bg-slate-500 group-hover:bg-slate-600'}`}
                    />
                  </button>
                ))}
              </div>
              {/* Hidden, not removed, in the scroll fallback: removing it could change the height and flip the mode. */}
              <span className={`ml-2 hidden sm:inline text-xs text-slate-600 ${overflowing ? 'invisible' : ''}`} aria-hidden={overflowing}>
                Scrollen zum Weiterblättern
              </span>
            </div>

            <div className="flex items-center gap-3 lg:gap-4 lg:mt-8 short:lg:mt-4">
              <p className="text-xs lg:text-sm text-slate-600 max-w-[140px] lg:max-w-[160px] leading-snug text-right lg:text-left lg:order-2">
                Scanne den Code mit dem Handy und probiere es aus!
              </p>
              <div className="w-20 h-20 lg:w-24 lg:h-24 shrink-0 bg-white rounded-xl shadow-lg ring-1 ring-accent-muted p-1.5 lg:p-2 lg:order-1">
                <img src="/Realgood%20AppQR.png" alt="QR-Code zur RealGood App" className="w-full h-full object-contain" />
              </div>
            </div>
          </div>
        </main>

        <footer className="w-full py-3 px-6 lg:px-12 flex items-center justify-between text-xs text-slate-600 border-t border-brand-muted">
          <span>© {new Date().getFullYear()} RealGood</span>
          <div className="flex items-center gap-6">
            <button type="button" onClick={() => setLegalOpen(true)} className="hover:text-brand-deep transition">Impressum</button>
            <button type="button" onClick={() => setLegalOpen(true)} className="hover:text-brand-deep transition">Datenschutz</button>
          </div>
        </footer>
      </div>

      <DatenschutzModal isOpen={legalOpen} onClose={() => setLegalOpen(false)} />
    </div>
  );
};
