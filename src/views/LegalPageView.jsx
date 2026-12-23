import { useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import { AccountDeletionContent, CommunityRulesContent, LegalContent } from '../components/LegalContent';
import { LEGAL_PAGES, LEGAL_PAGE_HEADINGS, LEGAL_PAGE_TITLES, LEGAL_PATHS } from '../utils/legalRoutes';

const renderContent = (page) => {
  switch (page) {
    case LEGAL_PAGES.accountDeletion:
      return (
        <>
          <AccountDeletionContent />
          <p className="text-sm text-slate-600">
            Mehr dazu in der{' '}
            <a
              href={LEGAL_PATHS[LEGAL_PAGES.privacy]}
              className="text-brand-strong font-medium underline underline-offset-2"
            >
              Datenschutzerklärung
            </a>
            .
          </p>
        </>
      );
    case LEGAL_PAGES.communityRules:
      return <CommunityRulesContent />;
    default:
      return <LegalContent />;
  }
};

// Public web page for a legal text (/datenschutz, /konto-loeschen,
// /nutzungsregeln). Shown on desktop and mobile alike, without login and
// without the app shell.
export const LegalPageView = ({ page }) => {
  useEffect(() => {
    document.title = LEGAL_PAGE_TITLES[page];
  }, [page]);

  return (
    <div className="min-h-screen bg-realbg">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-realbg/90 backdrop-blur-md border-b border-slate-200/60 px-5 pt-safe-4 pb-4">
        <div className="max-w-2xl mx-auto">
          <a href="/" className="inline-flex items-center gap-2 text-brand-strong font-semibold text-sm">
            <ArrowLeft size={18} />
            Zur Startseite
          </a>
          <h1
            className="mt-3 text-xl font-black text-slate-900 tracking-tight"
            style={{ fontFamily: 'Poppins, sans-serif' }}
          >
            {LEGAL_PAGE_HEADINGS[page]}
          </h1>
        </div>
      </div>

      {/* Content */}
      <main className="px-5 py-6 pb-safe-24 max-w-2xl mx-auto space-y-8">
        {renderContent(page)}
      </main>
    </div>
  );
};
