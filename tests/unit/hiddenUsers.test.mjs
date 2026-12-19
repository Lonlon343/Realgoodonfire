import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  HIDDEN_USERS_STORAGE_KEY,
  MAX_HIDDEN_USERS,
  addHiddenUser,
  canHideReviewAuthor,
  filterDupesByHiddenUsers,
  filterReviewsByHiddenUsers,
  getHiddenUserIds,
  normalizeHiddenUsers,
  readHiddenUsers,
  removeHiddenUser,
  writeHiddenUsers,
} from '../../src/utils/hiddenUsers.js';

// In-memory stand-in for window.localStorage.
const createMemoryStorage = (initial = {}) => {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => { data.set(key, String(value)); },
    removeItem: (key) => { data.delete(key); },
    dump: () => Object.fromEntries(data),
  };
};

const throwingStorage = {
  getItem: () => { throw new Error('SecurityError'); },
  setItem: () => { throw new Error('QuotaExceededError'); },
};

describe('HIDDEN_USERS_STORAGE_KEY', () => {
  it('is a versioned key', () => {
    assert.match(HIDDEN_USERS_STORAGE_KEY, /_v1$/);
  });
});

describe('normalizeHiddenUsers', () => {
  it('returns an empty list for non-arrays', () => {
    assert.deepEqual(normalizeHiddenUsers(null), []);
    assert.deepEqual(normalizeHiddenUsers(undefined), []);
    assert.deepEqual(normalizeHiddenUsers({ userId: 'a' }), []);
    assert.deepEqual(normalizeHiddenUsers('a'), []);
  });

  it('drops entries without a usable user id', () => {
    const result = normalizeHiddenUsers([
      null,
      'abc',
      { userName: 'Ohne Id' },
      { userId: '' },
      { userId: '   ' },
      { userId: 42 },
      { userId: 'u1', userName: 'Anna', hiddenAt: 5 },
    ]);
    assert.deepEqual(result, [{ userId: 'u1', userName: 'Anna', hiddenAt: 5 }]);
  });

  it('fills a default name and a null timestamp', () => {
    assert.deepEqual(
      normalizeHiddenUsers([{ userId: 'u1', userName: '  ', hiddenAt: 'gestern' }]),
      [{ userId: 'u1', userName: 'Foodie', hiddenAt: null }],
    );
    assert.deepEqual(
      normalizeHiddenUsers([{ userId: 'u2' }]),
      [{ userId: 'u2', userName: 'Foodie', hiddenAt: null }],
    );
  });

  it('trims and caps the stored name', () => {
    const [entry] = normalizeHiddenUsers([{ userId: 'u1', userName: `  ${'x'.repeat(200)}  ` }]);
    assert.equal(entry.userName.length, 80);
  });

  it('keeps the first entry per user id', () => {
    const result = normalizeHiddenUsers([
      { userId: 'u1', userName: 'Neu', hiddenAt: 2 },
      { userId: 'u1', userName: 'Alt', hiddenAt: 1 },
    ]);
    assert.deepEqual(result, [{ userId: 'u1', userName: 'Neu', hiddenAt: 2 }]);
  });

  it('caps the list length', () => {
    const many = Array.from({ length: MAX_HIDDEN_USERS + 10 }, (_, index) => ({ userId: `u${index}` }));
    assert.equal(normalizeHiddenUsers(many).length, MAX_HIDDEN_USERS);
  });
});

describe('readHiddenUsers', () => {
  it('returns an empty list without storage', () => {
    assert.deepEqual(readHiddenUsers(null), []);
    assert.deepEqual(readHiddenUsers(undefined), []);
    assert.deepEqual(readHiddenUsers({}), []);
  });

  it('returns an empty list when nothing is stored', () => {
    assert.deepEqual(readHiddenUsers(createMemoryStorage()), []);
  });

  it('survives broken JSON and unexpected shapes', () => {
    assert.deepEqual(readHiddenUsers(createMemoryStorage({ [HIDDEN_USERS_STORAGE_KEY]: '{kaputt' })), []);
    assert.deepEqual(readHiddenUsers(createMemoryStorage({ [HIDDEN_USERS_STORAGE_KEY]: '"text"' })), []);
    assert.deepEqual(readHiddenUsers(createMemoryStorage({ [HIDDEN_USERS_STORAGE_KEY]: 'null' })), []);
  });

  it('survives a storage that throws', () => {
    assert.deepEqual(readHiddenUsers(throwingStorage), []);
  });

  it('reads and normalizes a stored list', () => {
    const storage = createMemoryStorage({
      [HIDDEN_USERS_STORAGE_KEY]: JSON.stringify([{ userId: 'u1', userName: 'Anna', hiddenAt: 7 }, { foo: 1 }]),
    });
    assert.deepEqual(readHiddenUsers(storage), [{ userId: 'u1', userName: 'Anna', hiddenAt: 7 }]);
  });
});

describe('writeHiddenUsers', () => {
  it('writes the normalized list under the versioned key', () => {
    const storage = createMemoryStorage();
    const ok = writeHiddenUsers(storage, [{ userId: 'u1', userName: 'Anna', hiddenAt: 3 }, { bad: true }]);
    assert.equal(ok, true);
    assert.deepEqual(JSON.parse(storage.dump()[HIDDEN_USERS_STORAGE_KEY]), [
      { userId: 'u1', userName: 'Anna', hiddenAt: 3 },
    ]);
  });

  it('round-trips through readHiddenUsers', () => {
    const storage = createMemoryStorage();
    const list = [{ userId: 'u1', userName: 'Anna', hiddenAt: 3 }, { userId: 'u2', userName: 'Ben', hiddenAt: 4 }];
    writeHiddenUsers(storage, list);
    assert.deepEqual(readHiddenUsers(storage), list);
  });

  it('reports failure instead of throwing', () => {
    assert.equal(writeHiddenUsers(throwingStorage, []), false);
    assert.equal(writeHiddenUsers(null, []), false);
    assert.equal(writeHiddenUsers({}, []), false);
  });
});

describe('addHiddenUser', () => {
  it('puts a new user first with name and time', () => {
    const result = addHiddenUser([{ userId: 'u1', userName: 'Anna', hiddenAt: 1 }], { userId: 'u2', userName: 'Ben' }, 99);
    assert.deepEqual(result, [
      { userId: 'u2', userName: 'Ben', hiddenAt: 99 },
      { userId: 'u1', userName: 'Anna', hiddenAt: 1 },
    ]);
  });

  it('does not duplicate an already hidden user', () => {
    const list = [{ userId: 'u1', userName: 'Anna', hiddenAt: 1 }];
    assert.deepEqual(addHiddenUser(list, { userId: 'u1', userName: 'Anders' }, 99), list);
  });

  it('ignores a missing user id', () => {
    const list = [{ userId: 'u1', userName: 'Anna', hiddenAt: 1 }];
    assert.deepEqual(addHiddenUser(list, { userName: 'Niemand' }, 99), list);
    assert.deepEqual(addHiddenUser(list, null, 99), list);
  });

  it('does not mutate the input', () => {
    const list = [{ userId: 'u1', userName: 'Anna', hiddenAt: 1 }];
    const copy = structuredClone(list);
    addHiddenUser(list, { userId: 'u2', userName: 'Ben' }, 2);
    assert.deepEqual(list, copy);
  });

  it('tolerates a broken current list', () => {
    assert.deepEqual(addHiddenUser(undefined, { userId: 'u1', userName: 'Anna' }, 5), [
      { userId: 'u1', userName: 'Anna', hiddenAt: 5 },
    ]);
  });
});

describe('removeHiddenUser', () => {
  it('removes only the given user', () => {
    const list = [{ userId: 'u1', userName: 'Anna', hiddenAt: 1 }, { userId: 'u2', userName: 'Ben', hiddenAt: 2 }];
    assert.deepEqual(removeHiddenUser(list, 'u1'), [{ userId: 'u2', userName: 'Ben', hiddenAt: 2 }]);
  });

  it('leaves the list unchanged for unknown ids', () => {
    const list = [{ userId: 'u1', userName: 'Anna', hiddenAt: 1 }];
    assert.deepEqual(removeHiddenUser(list, 'u9'), list);
    assert.deepEqual(removeHiddenUser(undefined, 'u1'), []);
  });
});

describe('getHiddenUserIds', () => {
  it('returns a set of the ids', () => {
    const ids = getHiddenUserIds([{ userId: 'u1' }, { userId: 'u2' }]);
    assert.ok(ids instanceof Set);
    assert.deepEqual([...ids].sort(), ['u1', 'u2']);
  });

  it('returns an empty set for broken input', () => {
    assert.equal(getHiddenUserIds(null).size, 0);
  });
});

describe('filterReviewsByHiddenUsers', () => {
  const reviews = [
    { id: 'r1', userId: 'u1' },
    { id: 'r2', userId: 'u2' },
    { id: 'r3', userId: null },
    { id: 'r4' },
  ];

  it('drops reviews of hidden users only', () => {
    const result = filterReviewsByHiddenUsers(reviews, new Set(['u1']));
    assert.deepEqual(result.map((review) => review.id), ['r2', 'r3', 'r4']);
  });

  it('accepts an array of ids', () => {
    const result = filterReviewsByHiddenUsers(reviews, ['u2']);
    assert.deepEqual(result.map((review) => review.id), ['r1', 'r3', 'r4']);
  });

  it('returns the same array when nobody is hidden', () => {
    assert.equal(filterReviewsByHiddenUsers(reviews, new Set()), reviews);
    assert.equal(filterReviewsByHiddenUsers(reviews, undefined), reviews);
  });

  it('returns an empty list for non-array reviews', () => {
    assert.deepEqual(filterReviewsByHiddenUsers(null, new Set(['u1'])), []);
  });
});

describe('filterDupesByHiddenUsers', () => {
  const dupes = [
    { id: 'd1', createdBy: 'u1' },
    { id: 'd2', createdBy: 'u2' },
    { id: 'd3' },
  ];

  it('drops dupes created by hidden users', () => {
    const result = filterDupesByHiddenUsers(dupes, new Set(['u1']));
    assert.deepEqual(result.map((dupe) => dupe.id), ['d2', 'd3']);
  });

  it('returns the same array when nobody is hidden', () => {
    assert.equal(filterDupesByHiddenUsers(dupes, new Set()), dupes);
  });
});

describe('canHideReviewAuthor', () => {
  it('allows hiding the author of someone else\'s review', () => {
    assert.equal(canHideReviewAuthor({ userId: 'u1' }, 'me'), true);
  });

  it('allows guests to hide authors', () => {
    assert.equal(canHideReviewAuthor({ userId: 'u1' }, null), true);
    assert.equal(canHideReviewAuthor({ userId: 'u1' }, undefined), true);
  });

  it('never offers it for the viewer\'s own review', () => {
    assert.equal(canHideReviewAuthor({ userId: 'me' }, 'me'), false);
  });

  it('needs an author id', () => {
    assert.equal(canHideReviewAuthor({ userId: null }, 'me'), false);
    assert.equal(canHideReviewAuthor({}, null), false);
    assert.equal(canHideReviewAuthor(null, null), false);
  });
});
