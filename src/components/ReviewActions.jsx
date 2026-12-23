import { useEffect, useRef, useState } from 'react';
import { EyeOff, Flag, MoreHorizontal } from 'lucide-react';
import { ConfirmModal } from './ConfirmModal';
import { useShop } from '../context/useShop';
import { useBackHandler } from '../utils/useBackHandler';

// Options menu ("…") on a review card: "Bewertung melden" and "Nutzer
// ausblenden". The parent decides which actions apply; without any action the
// menu is not rendered. The labels are quoted in the community rules
// (LegalContent) - change both together.
export const ReviewActionsMenu = ({ onReport, onHide }) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handlePointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  useBackHandler(isOpen, () => setIsOpen(false));

  if (!onReport && !onHide) return null;

  const runAction = (action) => (event) => {
    event.stopPropagation();
    setIsOpen(false);
    action();
  };

  const itemClassName = 'flex w-full items-center gap-3 rounded-[0.9rem] px-3 py-2.5 text-left text-sm font-medium transition-colors';

  return (
    <div ref={containerRef} className="absolute right-3 top-3 z-10">
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          setIsOpen((prev) => !prev);
        }}
        className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
        aria-label="Optionen zur Bewertung"
        aria-haspopup="menu"
        aria-expanded={isOpen}
      >
        <MoreHorizontal size={18} strokeWidth={2} />
      </button>

      {isOpen ? (
        <div
          role="menu"
          className="absolute right-0 top-9 w-56 rounded-squircle border border-slate-100 bg-white p-1.5 shadow-lg animate-pop-in"
        >
          {onReport ? (
            <button
              type="button"
              role="menuitem"
              onClick={runAction(onReport)}
              className={`${itemClassName} text-red-600 hover:bg-red-50`}
            >
              <Flag size={16} strokeWidth={2} />
              Bewertung melden
            </button>
          ) : null}
          {onHide ? (
            <button
              type="button"
              role="menuitem"
              onClick={runAction(onHide)}
              className={`${itemClassName} text-slate-700 hover:bg-slate-50`}
            >
              <EyeOff size={16} strokeWidth={2} />
              Nutzer ausblenden
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};

// Confirmation for "Nutzer ausblenden". `review` is the review whose author is
// hidden; null keeps the dialog closed.
export const HideUserConfirmModal = ({ review, onClose, onHidden }) => {
  const { hideUser } = useShop();
  const userName = review?.userName?.trim() || 'Foodie';

  return (
    <ConfirmModal
      isOpen={Boolean(review?.userId)}
      title="Nutzer ausblenden?"
      message={`Du siehst dann keine Bewertungen und Dupe-Vorschläge von „${userName}“ mehr. Das gilt nur auf diesem Gerät. Im Profil unter „Ausgeblendete Nutzer“ kannst du das jederzeit rückgängig machen.`}
      confirmLabel="Ausblenden"
      onConfirm={() => {
        hideUser(review.userId, userName);
        onClose?.();
        onHidden?.(userName);
      }}
      onCancel={onClose}
    />
  );
};
