// Pure input logic for the non-scrolling landing page: wheel/touchpad, swipe
// and keyboard input are turned into chapter steps (-1 back, 0 none, 1 next).
// No DOM access here, so every rule is unit-testable.

/** Accumulated |deltaY| (px) needed before a wheel gesture counts as a step. */
export const WHEEL_THRESHOLD = 40;

/** After a step, wheel input is ignored this long (ms) to swallow inertia. */
export const STEP_LOCK_MS = 850;

/**
 * While locked, every wheel event pushes the lock end to at least now + this
 * (ms). The lock therefore ends only after STEP_LOCK_MS since the step AND a
 * wheel pause of this length, which swallows long touchpad inertia tails.
 */
export const WHEEL_QUIET_MS = 200;

/** Minimum vertical finger travel (px) for a swipe to count as a step. */
export const SWIPE_THRESHOLD = 40;

/** Clamp a chapter index to 0..count-1. */
export function clampIndex(index, count) {
  return Math.min(Math.max(index, 0), count - 1);
}

/** Fresh wheel state: empty accumulator, not locked. */
export function createWheelState() {
  return { acc: 0, lockUntil: 0 };
}

/**
 * Feed one wheel event into the state. Returns a new state (the input is not
 * mutated) and the step direction. While locked, deltas are discarded and
 * the lock is extended to at least now + WHEEL_QUIET_MS.
 */
export function applyWheel(state, deltaY, now) {
  if (now < state.lockUntil) {
    const lockUntil = Math.max(state.lockUntil, now + WHEEL_QUIET_MS);
    return { state: { acc: 0, lockUntil }, direction: 0 };
  }

  const acc = state.acc + deltaY;
  if (Math.abs(acc) >= WHEEL_THRESHOLD) {
    return {
      state: { acc: 0, lockUntil: now + STEP_LOCK_MS },
      direction: Math.sign(acc),
    };
  }

  return { state: { acc, lockUntil: state.lockUntil }, direction: 0 };
}

/** Swipe up (finger moves towards the top) → next chapter, down → previous. */
export function swipeDirection(startY, endY) {
  const travel = startY - endY;
  if (Math.abs(travel) < SWIPE_THRESHOLD) return 0;
  return Math.sign(travel);
}

const KEY_DIRECTIONS = {
  ArrowDown: 1,
  PageDown: 1,
  ' ': 1,
  ArrowUp: -1,
  PageUp: -1,
};

/**
 * Map a KeyboardEvent.key to a step direction; unknown keys yield 0.
 * Shift+Space goes back, as it scrolls up in browsers.
 */
export function keyDirection(key, shiftKey = false) {
  if (key === ' ' && shiftKey) return -1;
  return Object.hasOwn(KEY_DIRECTIONS, key) ? KEY_DIRECTIONS[key] : 0;
}
