// Auth state handling without an anonymous session (utils/authSession.js).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AUTH_SESSION_ACTION,
  getAuthSessionAction,
  removeAnonymousSession,
} from '../../src/utils/authSession.js';

const anonymousUser = { uid: 'anon-1', isAnonymous: true };
const realUser = { uid: 'user-1', isAnonymous: false };
const silent = () => {};

describe('getAuthSessionAction', () => {
  it('no user is a guest', () => {
    assert.equal(getAuthSessionAction(null), AUTH_SESSION_ACTION.SIGNED_OUT);
    assert.equal(getAuthSessionAction(undefined), AUTH_SESSION_ACTION.SIGNED_OUT);
  });

  it('a leftover anonymous session is removed, never shown as signed in', () => {
    assert.equal(getAuthSessionAction(anonymousUser), AUTH_SESSION_ACTION.REMOVE_ANONYMOUS);
  });

  it('a real account is signed in', () => {
    assert.equal(getAuthSessionAction(realUser), AUTH_SESSION_ACTION.SIGNED_IN);
  });
});

describe('removeAnonymousSession', () => {
  it('deletes the anonymous user and does not sign out separately', async () => {
    const calls = [];
    const result = await removeAnonymousSession(anonymousUser, {
      deleteUserFn: async (user) => { calls.push(['delete', user.uid]); },
      signOutFn: async () => { calls.push(['signOut']); },
      log: silent,
    });
    assert.equal(result, 'deleted');
    assert.deepEqual(calls, [['delete', 'anon-1']]);
  });

  it('falls back to signOut when deleteUser fails (e.g. requires-recent-login)', async () => {
    const calls = [];
    const logged = [];
    const result = await removeAnonymousSession(anonymousUser, {
      deleteUserFn: async () => {
        calls.push(['delete']);
        throw Object.assign(new Error('recent login'), { code: 'auth/requires-recent-login' });
      },
      signOutFn: async () => { calls.push(['signOut']); },
      log: (...args) => logged.push(args),
    });
    assert.equal(result, 'signed-out');
    assert.deepEqual(calls, [['delete'], ['signOut']]);
    assert.equal(logged.length, 1);
  });

  it('never throws when both calls fail, it only logs', async () => {
    const logged = [];
    const result = await removeAnonymousSession(anonymousUser, {
      deleteUserFn: async () => { throw new Error('offline'); },
      signOutFn: async () => { throw new Error('storage'); },
      log: (...args) => logged.push(args),
    });
    assert.equal(result, 'failed');
    assert.equal(logged.length, 2);
  });
});
