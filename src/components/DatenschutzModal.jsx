import { useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { AccountDeletionContent, CommunityRulesContent, LegalContent } from './LegalContent';
import { LEGAL_PAGES, LEGAL_PAGE_HEADINGS } from '../utils/legalRoutes';
import { useBackHandler } from '../utils/useBackHandler';

// In-app overlay of the legal texts. Linked pages (account deletion, community
// rules, privacy) open inside the overlay (state, no navigation): the native
// app has no server route for the public paths and a page load would drop the
// app state. "Zurück" returns from a linked page to `initialPage`, then closes.
export const DatenschutzModal = ({ isOpen, onClose, initialPage = LEGAL_PAGES.privacy }) => {
  const [linkedPage, setLinkedPage] = useState(null);
  const scrollRef = useRef(null);

  const page = linkedPage ?? initialPage;

  const scrollToTop = () => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  };

  const openPage = (nextPage) => {
    setLinkedPage(nextPage === initialPage ? null : nextPage);
    scrollToTop();
  };

  const handleBack = () => {
    if (linkedPage) {
      setLinkedPage(null);
      scrollToTop();
      return;
    }
    onClose();
  };

  // Back behaves like the "Zurück" button: linked page first, then close.
  useBackHandler(isOpen, handleBack);

  if (!isOpen) return null;

  const renderContent = () => {
    switch (page) {
      case LEGAL_PAGES.accountDeletion:
        return <AccountDeletionContent />;
      case LEGAL_PAGES.communityRules:
        return <CommunityRulesContent onOpenPrivacy={() => openPage(LEGAL_PAGES.privacy)} />;
      default:
        return (
          <LegalContent
            onOpenAccountDeletion={() => openPage(LEGAL_PAGES.accountDeletion)}
            onOpenCommunityRules={() => openPage(LEGAL_PAGES.communityRules)}
          />
        );
    }
  };

  return (
    <div
      ref={scrollRef}
      className="fixed inset-0 z-[120] bg-realbg overflow-y-auto overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-title"
    >
      {/* Header */}
      <div className="sticky top-0 z-10 bg-realbg/90 backdrop-blur-md border-b border-slate-200/60 px-5 pt-safe-4 pb-4">
        <button
          type="button"
          onClick={handleBack}
          className="flex items-center gap-2 text-brand-strong font-semibold text-sm"
        >
          <ArrowLeft size={18} />
          Zurück
        </button>
        <h1
          id="legal-title"
          className="mt-3 text-xl font-black text-slate-900 tracking-tight"
          style={{ fontFamily: 'Poppins, sans-serif' }}
        >
          {LEGAL_PAGE_HEADINGS[page] ?? LEGAL_PAGE_HEADINGS[LEGAL_PAGES.privacy]}
        </h1>
      </div>

      {/* Content */}
      <div className="px-5 py-6 pb-safe-24 max-w-2xl mx-auto space-y-8">
        {renderContent()}
      </div>
    </div>
  );
};
