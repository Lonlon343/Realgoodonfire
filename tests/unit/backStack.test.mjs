import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { backStack, createBackStack } from '../../src/utils/backStack.js';

describe('createBackStack', () => {
  it('reports an empty stack so the caller can fall back', () => {
    const stack = createBackStack();
    assert.equal(stack.handleBack(), false);
    assert.equal(stack.size, 0);
  });

  it('closes the entry registered last first', () => {
    const stack = createBackStack();
    const calls = [];
    const unregisterA = stack.push(() => calls.push('a'));
    const unregisterB = stack.push(() => calls.push('b'));

    assert.equal(stack.handleBack(), true);
    assert.deepEqual(calls, ['b']);

    // The owner unregisters once it has closed; then the next one is on top.
    unregisterB();
    stack.handleBack();
    assert.deepEqual(calls, ['b', 'a']);

    unregisterA();
    assert.equal(stack.handleBack(), false);
  });

  it('keeps an entry whose handler does not close (e.g. while submitting)', () => {
    const stack = createBackStack();
    let presses = 0;
    stack.push(() => { presses += 1; });

    stack.handleBack();
    stack.handleBack();
    assert.equal(presses, 2);
    assert.equal(stack.size, 1);
  });

  it('removes only the own registration when unregistering', () => {
    const stack = createBackStack();
    const calls = [];
    stack.push(() => calls.push('a'));
    const unregisterB = stack.push(() => calls.push('b'));
    stack.push(() => calls.push('c'));

    // A component in the middle closes by its own button.
    unregisterB();
    assert.equal(stack.size, 2);
    stack.handleBack();
    assert.deepEqual(calls, ['c']);
  });

  it('treats a double registration of the same handler as two entries', () => {
    const stack = createBackStack();
    let count = 0;
    const handler = () => { count += 1; };
    const first = stack.push(handler);
    const second = stack.push(handler);
    assert.equal(stack.size, 2);

    second();
    assert.equal(stack.size, 1);
    stack.handleBack();
    assert.equal(count, 1);

    first();
    assert.equal(stack.size, 0);
  });

  it('ignores a repeated unregister call', () => {
    const stack = createBackStack();
    stack.push(() => {});
    const unregister = stack.push(() => {});
    unregister();
    unregister();
    assert.equal(stack.size, 1);
  });

  it('exports a shared app-wide stack', () => {
    assert.equal(typeof backStack.push, 'function');
    assert.equal(typeof backStack.handleBack, 'function');
  });
});
