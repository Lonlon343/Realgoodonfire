import { useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { AccountDeletionContent, LegalContent } from './LegalContent';

// In-app overlay of the legal texts. The account deletion page opens inside
// the overlay (state, no navigation): the native app has no server route for
// /konto-loeschen and a page load would drop the app state.
export const DatenschutzModal = ({ isOpen, onClose }) => {
  const [showAccountDeletion, setShowAccountDeletion] = useState(false);
  const scrollRef = useRef(null);

  if (!isOpen) return null;

  const scrollToTop = () => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  };

  const openAccountDeletion = () => {
    setShowAccountDeletion(true);
    scrollToTop();
  };

  const handleBack = () => {
    if (showAccountDeletion) {
      setShowAccountDeletion(false);
      scrollToTop();
      return;
    }
    onClose();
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
      <div className="sticky top-0 z-10 bg-realbg/90 backdrop-blur-md border-b border-slate-200/60 px-5 py-4">
        <button
          type="button"
          onClick={handleBack}
          className="flex items-center gap-2 text-realgreen font-semibold text-sm"
        >
          <ArrowLeft size={18} />
          Zurück
        </button>
        <h1
          id="legal-title"
          className="mt-3 text-xl font-black text-slate-900 tracking-tight"
          style={{ fontFamily: 'Poppins, sans-serif' }}
        >
          {showAccountDeletion ? 'Konto löschen' : <>Impressum &amp; Datenschutz</>}
        </h1>
      </div>

      {/* Content */}
      <div className="px-5 py-6 pb-24 max-w-2xl mx-auto space-y-8">
        {showAccountDeletion ? (
          <AccountDeletionContent />
        ) : (
          <LegalContent onOpenAccountDeletion={openAccountDeletion} />
        )}
      </div>
    </div>
  );
};
