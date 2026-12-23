import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { GOOGLE_LOGIN_ENABLED, isGoogleLoginAvailable } from '../../src/utils/platform.js';

describe('isGoogleLoginAvailable', () => {
  it('is switched off for now (decision 2026-12-23)', () => {
    assert.equal(GOOGLE_LOGIN_ENABLED, false);
  });

  it('hides Google login everywhere while switched off', () => {
    assert.equal(isGoogleLoginAvailable(), false);
    assert.equal(isGoogleLoginAvailable(false), false);
    assert.equal(isGoogleLoginAvailable(true), false);
  });

  it('offers Google login on the web once switched on', () => {
    assert.equal(isGoogleLoginAvailable(false, true), true);
  });

  it('keeps Google login hidden inside the native app even when switched on', () => {
    assert.equal(isGoogleLoginAvailable(true, true), false);
  });
});
