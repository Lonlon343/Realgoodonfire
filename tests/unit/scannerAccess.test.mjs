import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SCANNER_ACCESS, getScannerAccess, openScanner } from '../../src/utils/scannerAccess.js';

describe('getScannerAccess', () => {
  it('waits while the auth state is loading, whatever the user', () => {
    assert.equal(getScannerAccess({ currentUser: null, authLoading: true }), SCANNER_ACCESS.LOADING);
    assert.equal(getScannerAccess({ currentUser: { uid: 'u1' }, authLoading: true }), SCANNER_ACCESS.LOADING);
  });

  it('locks the scanner for guests (anonymous session is currentUser null)', () => {
    assert.equal(getScannerAccess({ currentUser: null, authLoading: false }), SCANNER_ACCESS.LOCKED);
    assert.equal(getScannerAccess({ currentUser: undefined, authLoading: false }), SCANNER_ACCESS.LOCKED);
  });

  it('allows a signed-in account', () => {
    assert.equal(getScannerAccess({ currentUser: { uid: 'u1' }, authLoading: false }), SCANNER_ACCESS.ALLOWED);
  });
});

describe('openScanner', () => {
  it('switches to the scanner tab and asks for an account', () => {
    const calls = [];
    openScanner(
      (tab) => calls.push(['tab', tab]),
      (callback) => {
        calls.push(['requireAuth', typeof callback]);
        callback();
      },
    );
    assert.deepEqual(calls, [['tab', 'scanner'], ['requireAuth', 'function']]);
  });
});
