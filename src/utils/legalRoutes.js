// Public legal pages of the web build. There is no router: the app checks the
// path once on load (vercel.json serves index.html for every path).
export const LEGAL_PAGES = {
  privacy: 'privacy',
  accountDeletion: 'accountDeletion',
};

export const LEGAL_PATHS = {
  [LEGAL_PAGES.privacy]: '/datenschutz',
  [LEGAL_PAGES.accountDeletion]: '/konto-loeschen',
};

export const LEGAL_PAGE_TITLES = {
  [LEGAL_PAGES.privacy]: 'Impressum & Datenschutz – RealGood',
  [LEGAL_PAGES.accountDeletion]: 'Konto löschen – RealGood',
};

// Strips trailing slashes and ignores case, so "/Datenschutz/" matches too.
const normalizePath = (pathname) => {
  if (typeof pathname !== 'string') return '';
  const trimmed = pathname.replace(/\/+$/, '');
  return trimmed.toLowerCase();
};

// Returns the legal page for a pathname, or null for every other path.
export const getLegalPage = (pathname) => {
  const normalized = normalizePath(pathname);
  const match = Object.entries(LEGAL_PATHS).find(([, path]) => path === normalized);
  return match ? match[0] : null;
};
