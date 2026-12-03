import { useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import { AccountDeletionContent, LegalContent } from '../components/LegalContent';
import { LEGAL_PAGES, LEGAL_PAGE_TITLES, LEGAL_PATHS } from '../utils/legalRoutes';

const HEADINGS = {
  [LEGAL_PAGES.privacy]: 'Impressum & Datenschutz',
  [LEGAL_PAGES.accountDeletion]: 'Konto löschen',
};

// Public web page for a legal text (/datenschutz, /konto-loeschen). Shown on
// desktop and mobile alike, without login and without the app shell.
export const LegalPageView = ({ page }) => {
  useEffect(() => {
    document.title = LEGAL_PAGE_TITLES[page];
  }, [page]);

  return (
    <div className="min-h-screen bg-realbg">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-realbg/90 backdrop-blur-md border-b border-slate-200/60 px-5 py-4">
        <div className="max-w-2xl mx-auto">
          <a href="/" className="inline-flex items-center gap-2 text-realgreen font-semibold text-sm">
            <ArrowLeft size={18} />
            Zur Startseite
          </a>
          <h1
            className="mt-3 text-xl font-black text-slate-900 tracking-tight"
            style={{ fontFamily: 'Poppins, sans-serif' }}
          >
            {HEADINGS[page]}
          </h1>
        </div>
      </div>

      {/* Content */}
      <main className="px-5 py-6 pb-24 max-w-2xl mx-auto space-y-8">
        {page === LEGAL_PAGES.accountDeletion ? (
          <>
            <AccountDeletionContent />
            <p className="text-sm text-slate-600">
              Mehr dazu in der{' '}
              <a
                href={LEGAL_PATHS[LEGAL_PAGES.privacy]}
                className="text-realgreen font-medium underline underline-offset-2"
              >
                Datenschutzerklärung
              </a>
              .
            </p>
          </>
        ) : (
          <LegalContent />
        )}
      </main>
    </div>
  );
};
