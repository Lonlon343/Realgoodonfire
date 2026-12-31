import { useEffect, useRef, useState } from 'react';
import { EyeOff, Flag, MoreHorizontal, UserX } from 'lucide-react';
import { ConfirmModal } from './ConfirmModal';
import { useShop } from '../context/useShop';
import { useBackHandler } from '../utils/useBackHandler';

// Options menu ("…") in the top right corner of a card. The card needs
// `position: relative`. Items without an `onSelect` are left out; without any
// item the menu is not rendered.
const ActionsMenu = ({ label, items }) => {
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

  const activeItems = items.filter((item) => item.onSelect);

  if (activeItems.length === 0) return null;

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
        aria-label={label}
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
          {activeItems.map((item) => (
            <button
              key={item.key}
              type="button"
              role="menuitem"
              onClick={runAction(item.onSelect)}
              className={`${itemClassName} ${item.isReport ? 'text-red-600 hover:bg-red-50' : 'text-slate-700 hover:bg-slate-50'}`}
            >
              <item.icon size={16} strokeWidth={2} />
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
};

// The labels of both menus are quoted in the community rules (LegalContent):
// change them together. The parent decides which actions apply.
export const ReviewActionsMenu = ({ onReport, onReportUser, onHide }) => (
  <ActionsMenu
    label="Optionen zur Bewertung"
    items={[
      { key: 'report', label: 'Bewertung melden', icon: Flag, isReport: true, onSelect: onReport },
      { key: 'report-user', label: 'Nutzer melden', icon: UserX, isReport: true, onSelect: onReportUser },
      { key: 'hide', label: 'Nutzer ausblenden', icon: EyeOff, onSelect: onHide },
    ]}
  />
);

export const DupeActionsMenu = ({ onReport }) => (
  <ActionsMenu
    label="Optionen zum Dupe"
    items={[{ key: 'report', label: 'Dupe melden', icon: Flag, isReport: true, onSelect: onReport }]}
  />
);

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
