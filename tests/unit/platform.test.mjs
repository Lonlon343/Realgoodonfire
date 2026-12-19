import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isGoogleLoginAvailable } from '../../src/utils/platform.js';

describe('isGoogleLoginAvailable', () => {
  it('offers Google login on the web', () => {
    assert.equal(isGoogleLoginAvailable(false), true);
    assert.equal(isGoogleLoginAvailable(), true);
  });

  it('hides Google login inside the native app', () => {
    assert.equal(isGoogleLoginAvailable(true), false);
  });
});
