import { useBackHandler } from '../utils/useBackHandler';

const getDisplayScore = (score) => {
  const normalizedScore = Number.isFinite(score) ? score : 0;
  return Math.max(0, Math.min(100, Math.round(normalizedScore)));
};

export const DupeSuccessModal = ({
  isOpen,
  initialMatchScore = 0,
  onGoHome,
}) => {
  // The only action of this dialog; the back button takes the same way out.
  useBackHandler(isOpen, onGoHome);

  if (!isOpen) {
    return null;
  }

  const displayScore = getDisplayScore(initialMatchScore);

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center px-5 pt-safe-5 pb-safe-5" role="dialog" aria-modal="true" aria-labelledby="dupe-success-title">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-md" />

      <div className="relative z-10 max-h-full w-full max-w-md overflow-y-auto overscroll-contain rounded-squircle bg-white p-6 shadow-2xl animate-pop-in">
        <div className="mb-6 text-center">
          <span className="mb-3 block text-5xl">🎉</span>
          <h2 id="dupe-success-title" className="text-3xl font-bold text-slate-900" style={{ fontFamily: 'Poppins, sans-serif' }}>
            Dupe eingereicht!
          </h2>
        </div>

        <div className="mb-6 rounded-squircle border border-accent-muted bg-accent-soft p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <span className="text-sm font-semibold text-slate-700">System-Startwert</span>
            <span className="text-sm font-bold text-accent-strong">{displayScore}%</span>
          </div>

          <div
            className="h-3 overflow-hidden rounded-full bg-white ring-1 ring-accent-muted"
            role="progressbar"
            aria-valuenow={displayScore}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Initialer Match-Score"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-accent-mid to-accent transition-all duration-700 ease-out"
              style={{ width: `${displayScore}%` }}
            />
          </div>

          <p className="mt-3 text-sm leading-relaxed text-slate-500">
            Dein Match-Score startet bei <span className="font-semibold text-slate-700">{displayScore}%</span> (berechnet aus der Preisersparnis und deiner eigenen Zustimmung).
          </p>
        </div>

        <div className="mb-6 rounded-squircle bg-slate-100 px-4 py-4 text-sm leading-relaxed text-slate-600">
          <span className="mb-1 block font-semibold text-slate-800">Was passiert jetzt?</span>
          Dein Dupe ist gespeichert. Der „Dupe Alarm“ auf der Startseite zeigt die fünf Dupes mit dem höchsten Match-Score. Jedes 👍 anderer Foodies hebt den Score, jedes 👎 senkt ihn.
        </div>

        <button
          type="button"
          onClick={onGoHome}
          className="w-full rounded-squircle btn-brand px-5 py-3.5 text-sm font-semibold"
        >
          Zur Startseite
        </button>
      </div>
    </div>
  );
};