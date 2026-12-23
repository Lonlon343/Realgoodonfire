// What the app does with a Firebase Auth state. The app no longer creates an
// anonymous session; a device that still holds one from an older version gets
// it removed on start. Pure: the Firebase calls are passed in for the tests.

export const AUTH_SESSION_ACTION = Object.freeze({
  SIGNED_OUT: 'signed-out', // no user: guest, loading ends
  SIGNED_IN: 'signed-in', // real account
  REMOVE_ANONYMOUS: 'remove-anonymous', // leftover anonymous session: clean up first
});

export const getAuthSessionAction = (user) => {
  if (!user) return AUTH_SESSION_ACTION.SIGNED_OUT;
  return user.isAnonymous ? AUTH_SESSION_ACTION.REMOVE_ANONYMOUS : AUTH_SESSION_ACTION.SIGNED_IN;
};

// Removes a leftover anonymous session. deleteUser also removes the orphaned
// entry in Firebase Auth; if that fails (offline, or Firebase asks for a recent
// sign-in), signOut at least clears the session on the device. Never throws.
// Returns 'deleted' | 'signed-out' | 'failed'.
export async function removeAnonymousSession(user, { deleteUserFn, signOutFn, log = console.error }) {
  try {
    await deleteUserFn(user);
    return 'deleted';
  } catch (error) {
    log('Alte anonyme Sitzung konnte nicht gelöscht werden:', error?.code, error);
  }

  try {
    await signOutFn();
    return 'signed-out';
  } catch (error) {
    log('Alte anonyme Sitzung konnte nicht abgemeldet werden:', error?.code, error);
    return 'failed';
  }
}
