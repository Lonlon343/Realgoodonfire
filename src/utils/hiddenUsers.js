// Users a viewer has hidden ("Nutzer ausblenden"). The list lives only in
// this device's localStorage, independent of the account, so it works for
// guests too. All functions are pure; the storage is passed in.

export const HIDDEN_USERS_STORAGE_KEY = 'realgood_hidden_users_v1';
export const MAX_HIDDEN_USERS = 500;

const MAX_USER_NAME_LENGTH = 80;
const DEFAULT_USER_NAME = 'Foodie';

const normalizeEntry = (entry) => {
  if (!entry || typeof entry !== 'object') return null;

  const { userId, userName, hiddenAt } = entry;
  if (typeof userId !== 'string' || userId.trim() === '') return null;

  const trimmedName = typeof userName === 'string' ? userName.trim() : '';

  return {
    userId,
    userName: trimmedName ? trimmedName.slice(0, MAX_USER_NAME_LENGTH) : DEFAULT_USER_NAME,
    hiddenAt: typeof hiddenAt === 'number' && Number.isFinite(hiddenAt) ? hiddenAt : null,
  };
};

// Keeps valid entries, the first one per user id, at most MAX_HIDDEN_USERS.
export const normalizeHiddenUsers = (value) => {
  if (!Array.isArray(value)) return [];

  const seen = new Set();
  const result = [];

  for (const entry of value) {
    const normalized = normalizeEntry(entry);
    if (!normalized || seen.has(normalized.userId)) continue;
    seen.add(normalized.userId);
    result.push(normalized);
    if (result.length >= MAX_HIDDEN_USERS) break;
  }

  return result;
};

// Returns the browser's localStorage, or null where it is missing or blocked
// (private mode, disabled site data, node).
export const getDefaultStorage = () => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};

export const readHiddenUsers = (storage) => {
  if (!storage || typeof storage.getItem !== 'function') return [];

  try {
    const raw = storage.getItem(HIDDEN_USERS_STORAGE_KEY);
    if (!raw) return [];
    return normalizeHiddenUsers(JSON.parse(raw));
  } catch {
    return [];
  }
};

// Returns false instead of throwing when the list cannot be stored.
export const writeHiddenUsers = (storage, users) => {
  if (!storage || typeof storage.setItem !== 'function') return false;

  try {
    storage.setItem(HIDDEN_USERS_STORAGE_KEY, JSON.stringify(normalizeHiddenUsers(users)));
    return true;
  } catch {
    return false;
  }
};

// Newest first; an already hidden user keeps its original entry.
export const addHiddenUser = (users, user, now) => {
  const current = normalizeHiddenUsers(users);
  const entry = normalizeEntry({ userId: user?.userId, userName: user?.userName, hiddenAt: now });

  if (!entry || current.some((item) => item.userId === entry.userId)) {
    return current;
  }

  return normalizeHiddenUsers([entry, ...current]);
};

export const removeHiddenUser = (users, userId) => (
  normalizeHiddenUsers(users).filter((item) => item.userId !== userId)
);

export const getHiddenUserIds = (users) => new Set(normalizeHiddenUsers(users).map((item) => item.userId));

const toIdSet = (hiddenUserIds) => {
  if (hiddenUserIds instanceof Set) return hiddenUserIds;
  if (Array.isArray(hiddenUserIds)) return new Set(hiddenUserIds);
  return new Set();
};

const filterByAuthor = (items, hiddenUserIds, authorKey) => {
  if (!Array.isArray(items)) return [];

  const ids = toIdSet(hiddenUserIds);
  if (ids.size === 0) return items;

  return items.filter((item) => !(item?.[authorKey] && ids.has(item[authorKey])));
};

// Reviews carry the author in `userId`; reviews without one stay visible.
export const filterReviewsByHiddenUsers = (reviews, hiddenUserIds) => (
  filterByAuthor(reviews, hiddenUserIds, 'userId')
);

// Dupes are shown without an author but store it in `createdBy`.
export const filterDupesByHiddenUsers = (dupes, hiddenUserIds) => (
  filterByAuthor(dupes, hiddenUserIds, 'createdBy')
);

// "Nutzer ausblenden" (and "Nutzer melden" for accounts) is offered for reviews with an author that are not the
// viewer's own. `viewerId` is the signed-in uid, or null for guests.
export const canHideReviewAuthor = (review, viewerId) => (
  typeof review?.userId === 'string' && review.userId !== '' && review.userId !== viewerId
);
