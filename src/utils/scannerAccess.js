// Scanning needs a real account (owner decision 2026-12-23). Guests have
// `currentUser === null`; AuthContext never exposes an anonymous session (an
// old one left by an earlier app version is removed on start).

export const SCANNER_ACCESS = Object.freeze({
  LOADING: 'loading', // auth state not known yet: show neither camera nor hint
  ALLOWED: 'allowed',
  LOCKED: 'locked',
});

export const getScannerAccess = ({ currentUser, authLoading }) => {
  if (authLoading) return SCANNER_ACCESS.LOADING;
  return currentUser ? SCANNER_ACCESS.ALLOWED : SCANNER_ACCESS.LOCKED;
};

// Every way into the scanner tab. The tab opens for everyone and stays locked
// for guests; requireAuth opens the login dialog on top for them. After a
// successful login the open scanner unlocks by itself, so nobody has to tap
// the scan button again.
export const openScanner = (onTabChange, requireAuth) => {
  onTabChange('scanner');
  requireAuth(() => {});
};
