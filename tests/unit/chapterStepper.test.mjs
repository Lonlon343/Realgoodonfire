// Pure unit tests for the landing page step logic: wheel/touchpad, swipe and
// arrow keys turn into exactly one chapter step per gesture.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  STEP_LOCK_MS,
  SWIPE_THRESHOLD,
  WHEEL_QUIET_MS,
  WHEEL_THRESHOLD,
  applyWheel,
  clampIndex,
  createWheelState,
  keyDirection,
  swipeDirection,
} from '../../src/landing/chapterStepper.js';

describe('constants', () => {
  it('match the agreed tuning values', () => {
    assert.equal(WHEEL_THRESHOLD, 40);
    assert.equal(STEP_LOCK_MS, 850);
    assert.equal(SWIPE_THRESHOLD, 40);
    assert.equal(WHEEL_QUIET_MS, 200);
  });
});

describe('clampIndex', () => {
  it('keeps the index within 0..count-1', () => {
    assert.equal(clampIndex(5, 5), 4);
    assert.equal(clampIndex(-1, 5), 0);
    assert.equal(clampIndex(2, 5), 2);
  });
});

describe('applyWheel', () => {
  it('starts unlocked with an empty accumulator', () => {
    assert.deepEqual(createWheelState(), { acc: 0, lockUntil: 0 });
  });

  it('accumulates small deltas until the threshold is reached', () => {
    let state = createWheelState();
    let result = applyWheel(state, 15, 0);
    assert.equal(result.direction, 0);
    state = result.state;
    result = applyWheel(state, 15, 10);
    assert.equal(result.direction, 0);
    state = result.state;
    result = applyWheel(state, 15, 20);
    assert.equal(result.direction, 1);
    assert.equal(result.state.acc, 0);
    assert.equal(result.state.lockUntil, 20 + STEP_LOCK_MS);
  });

  it('steps backwards on negative deltas', () => {
    const result = applyWheel(createWheelState(), -120, 0);
    assert.equal(result.direction, -1);
  });

  it('locks after a step and unlocks after STEP_LOCK_MS', () => {
    let result = applyWheel(createWheelState(), 120, 0);
    assert.equal(result.direction, 1);
    result = applyWheel(result.state, 120, 400);
    assert.equal(result.direction, 0);
    assert.equal(result.state.acc, 0);
    result = applyWheel(result.state, 120, 900);
    assert.equal(result.direction, 1);
  });

  it('turns a touchpad inertia burst into exactly one step', () => {
    let state = createWheelState();
    let steps = 0;
    for (let i = 0; i < 20; i += 1) {
      const result = applyWheel(state, 30, i * 40); // t = 0..760 ms
      state = result.state;
      if (result.direction !== 0) steps += 1;
    }
    assert.equal(steps, 1);
  });

  describe('decaying touchpad inertia (macOS-like tail beyond STEP_LOCK_MS)', () => {
    const deltas = [120, 90, 70, 50, 40, 30, 22, 16, 12, 9, 7, 5, 4, 3, 3, 2, 2, 1, 1, 1];
    const lastT = (deltas.length - 1) * 80; // 1520 ms

    const runBurst = () => {
      let state = createWheelState();
      let steps = 0;
      deltas.forEach((delta, i) => {
        const result = applyWheel(state, delta, i * 80);
        state = result.state;
        if (result.direction !== 0) steps += 1;
      });
      return { state, steps };
    };

    it('yields exactly one step for the whole burst', () => {
      assert.equal(runBurst().steps, 1);
    });

    it('swallows a long tail of small deltas that outlasts STEP_LOCK_MS', () => {
      // One flick, then 6 px every 40 ms until t = 1600: the tail after 850 ms
      // alone sums to well above WHEEL_THRESHOLD.
      let result = applyWheel(createWheelState(), 120, 0);
      let steps = result.direction !== 0 ? 1 : 0;
      for (let t = 40; t <= 1600; t += 40) {
        result = applyWheel(result.state, 6, t);
        if (result.direction !== 0) steps += 1;
      }
      assert.equal(steps, 1);
    });

    it('steps again once the wheel was quiet for WHEEL_QUIET_MS', () => {
      const { state } = runBurst();
      assert.equal(applyWheel(state, 60, lastT + 250).direction, 1);
    });

    it('does not step when the gap is shorter than WHEEL_QUIET_MS', () => {
      const { state } = runBurst();
      assert.equal(applyWheel(state, 60, lastT + 100).direction, 0);
    });
  });

  it('does not mutate the passed state', () => {
    const state = createWheelState();
    applyWheel(state, 120, 0);
    assert.deepEqual(state, { acc: 0, lockUntil: 0 });
  });
});

describe('swipeDirection', () => {
  it('maps a swipe up (finger moves up) to the next chapter', () => {
    assert.equal(swipeDirection(300, 250), 1);
  });

  it('maps a swipe down to the previous chapter', () => {
    assert.equal(swipeDirection(250, 300), -1);
  });

  it('ignores movements below the threshold', () => {
    assert.equal(swipeDirection(300, 270), 0);
    assert.equal(swipeDirection(270, 300), 0);
  });
});

describe('keyDirection', () => {
  it('maps forward keys to 1', () => {
    assert.equal(keyDirection('ArrowDown'), 1);
    assert.equal(keyDirection('PageDown'), 1);
    assert.equal(keyDirection(' '), 1);
  });

  it('maps backward keys to -1', () => {
    assert.equal(keyDirection('ArrowUp'), -1);
    assert.equal(keyDirection('PageUp'), -1);
  });

  it('ignores other keys', () => {
    assert.equal(keyDirection('Tab'), 0);
    assert.equal(keyDirection('Enter'), 0);
  });

  it('maps Shift+Space to -1 and leaves the other keys unchanged by Shift', () => {
    assert.equal(keyDirection(' ', true), -1);
    assert.equal(keyDirection('ArrowDown', true), 1);
    assert.equal(keyDirection('PageUp', true), -1);
    assert.equal(keyDirection('Tab', true), 0);
  });
});
