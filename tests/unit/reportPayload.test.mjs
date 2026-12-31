import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { REPORT_TARGETS, buildReportPayload } from '../../src/services/payloads.js';

const build = (target, details) => buildReportPayload({
  target, reporterUserId: 'me', reason: 'spam', details, createdAt: 'now',
});

describe('buildReportPayload', () => {
  it('keeps the original form for reviews', () => {
    assert.deepEqual(build({ type: REPORT_TARGETS.REVIEW, id: 'r1' }), {
      reviewId: 'r1', reporterUserId: 'me', reason: 'spam', details: null, status: 'pending', createdAt: 'now',
    });
  });

  it('stores users and dupes in their own field only', () => {
    const user = build({ type: REPORT_TARGETS.USER, id: 'u1', userName: 'Lena' });
    const dupe = build({ type: REPORT_TARGETS.DUPE, id: 'a_b' });

    assert.equal(user.reportedUserId, 'u1');
    assert.equal(dupe.reportedDupeId, 'a_b');
    assert.equal(Object.keys(user).length, 6);
    assert.equal(Object.keys(dupe).length, 6);
  });

  it('trims the details', () => {
    assert.equal(build({ type: REPORT_TARGETS.USER, id: 'u1' }, '  Text ').details, 'Text');
    assert.equal(build({ type: REPORT_TARGETS.USER, id: 'u1' }, '   ').details, null);
  });

  it('refuses an unknown type and a missing id', () => {
    assert.throws(() => build({ type: 'product', id: 'p1' }));
    assert.throws(() => build({ type: REPORT_TARGETS.DUPE, id: '' }));
    assert.throws(() => build(null));
  });
});

describe('Android manifest', () => {
  it('locks the app to portrait', () => {
    const manifest = readFileSync(new URL('../../android/app/src/main/AndroidManifest.xml', import.meta.url), 'utf8');
    assert.match(manifest, /android:screenOrientation="portrait"/);
  });
});
