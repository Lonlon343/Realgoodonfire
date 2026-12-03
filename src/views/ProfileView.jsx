import { useEffect, useState } from 'react';
import { ChevronDown, EyeOff, FileText, Flame, Loader2, LogOut, RefreshCw, ShieldCheck, Star, Trash2 } from 'lucide-react';
import { Avatar } from '../components/Avatar';
import { ConfirmModal } from '../components/ConfirmModal';
import { DatenschutzModal } from '../components/DatenschutzModal';
import { ProductDetailModal } from '../components/ProductDetailModal';
import { StarRating } from '../components/StarRating';
import { useAuth } from '../context/useAuth';
import { useShop } from '../context/useShop';
import { LEGAL_PAGES } from '../utils/legalRoutes';

// "Ausgeblendete Nutzer": device-local list with "Wieder anzeigen" per entry.
// The labels are quoted in the community rules (LegalContent).
const HiddenUsersSection = () => {
  const { hiddenUsers, unhideUser } = useShop();
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div>
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        aria-expanded={isExpanded}
        aria-controls="hidden-users-list"
        className="w-full flex items-center gap-3 rounded-squircle px-4 py-3 text-left text-sm font-medium text-slate-500 transition-colors hover:bg-slate-50"
      >
        <EyeOff size={16} className="text-slate-400" />
        <span className="flex-1">Ausgeblendete Nutzer</span>
        {hiddenUsers.length > 0 ? (
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-500">
            {hiddenUsers.length}
          </span>
        ) : null}
        <ChevronDown
          size={16}
          className={`text-slate-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
        />
      </button>

      {isExpanded ? (
        <div id="hidden-users-list" className="mt-1 mb-2 px-1">
          {hiddenUsers.length === 0 ? (
            <p className="rounded-squircle bg-white border border-slate-100 px-4 py-4 text-sm text-slate-400 shadow-sm">
              Du hast niemanden ausgeblendet.
            </p>
          ) : (
            <ul className="space-y-2">
              {hiddenUsers.map((user) => (
                <li
                  key={user.userId}
                  className="flex items-center gap-3 rounded-squircle bg-white border border-slate-100 px-4 py-3 shadow-sm"
                >
                  <Avatar name={user.userName} className="h-9 w-9 flex-shrink-0 rounded-full" />
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-800">
                    {user.userName}
                  </span>
                  <button
                    type="button"
                    onClick={() => unhideUser(user.userId)}
                    className="flex-shrink-0 rounded-squircle border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-realgreen transition-all hover:border-emerald-300 hover:bg-emerald-100/80"
                  >
                    Wieder anzeigen
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
};

export const ProfileView = () => {
  const { currentUser, authLoading, logout, deleteAccount, setIsLoginModalOpen, clearAuthError } = useAuth();
  const { getUserReviews, hiddenUsers } = useShop();

  const [userReviews, setUserReviews] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  // null = closed, otherwise the LEGAL_PAGES page the overlay opens with.
  const [legalPage, setLegalPage] = useState(null);
  const [detailProduct, setDetailProduct] = useState(null);

  useEffect(() => {
    if (!currentUser?.uid) {
      setUserReviews([]);
      setLoadError('');
      return;
    }

    let isActive = true;

    const load = async () => {
      setIsLoading(true);
      setLoadError('');
      try {
        const reviews = await getUserReviews(currentUser.uid);
        if (isActive) setUserReviews(reviews);
      } catch (error) {
        console.error('Fehler beim Laden der Profil-Reviews:', error);
        if (isActive) {
          setUserReviews([]);
          setLoadError('Deine Bewertungen konnten nicht geladen werden. Prüfe deine Verbindung.');
        }
      } finally {
        if (isActive) setIsLoading(false);
      }
    };

    load();

    return () => { isActive = false; };
  }, [currentUser?.uid, getUserReviews, reloadKey]);

  const reviewCount = userReviews.length;
  const hypeCount = userReviews.filter((r) => r.rating >= 4).length;
  const recentReviews = userReviews.slice(0, 3);

  const handleDeleteConfirmed = async () => {
    setIsDeleteConfirmOpen(false);
    setDeleteError('');
    setIsDeleting(true);

    try {
      const result = await deleteAccount();

      // On success the auth state changes and this view shows the logged-out card.
      if (!result.ok) {
        setDeleteError(result.reason === 'reauth'
          ? 'Aus Sicherheitsgründen musst du dich kurz vorher frisch angemeldet haben. Bitte melde dich ab, wieder an und lösche dein Konto dann erneut.'
          : 'Dein Konto konnte nicht gelöscht werden. Bitte versuche es erneut.');
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await logout();
    } finally {
      setIsLoggingOut(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-realbg px-5 py-10 pb-32 flex items-center justify-center" role="status" aria-label="Profil wird geladen">
        <Loader2 size={32} className="animate-spin text-realgreen" />
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-realbg px-5 py-10 pb-32 flex items-center justify-center">
        <div className="w-full max-w-sm rounded-squircle bg-white p-8 text-center shadow-xl border border-slate-100">
          <span className="text-5xl block mb-4">🍔</span>
          <h1 className="text-2xl font-black text-realgreen tracking-tight mb-2" style={{ fontFamily: 'Poppins, sans-serif' }}>
            RealGood
          </h1>
          <p className="text-slate-700 font-semibold mb-2">Logge dich ein, um dein Foodie-Profil zu sehen</p>
          <p className="text-sm text-slate-400 mb-6">Speichere Bewertungen, verfolge deine Hypes und baue deinen Foodie-Verlauf auf.</p>
          <button
            type="button"
            onClick={() => {
              clearAuthError();
              setIsLoginModalOpen(true);
            }}
            className="w-full rounded-squircle bg-realgreen px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-emerald-500/20 transition-transform hover:scale-[1.01]"
          >
            Einloggen oder registrieren
          </button>
          {hiddenUsers.length > 0 ? (
            <div className="mt-6 border-t border-slate-100 pt-4 text-left">
              <HiddenUsersSection />
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-realbg px-5 pt-8 pb-32">
      <div className="mx-auto max-w-md">

        {/* Avatar + Name */}
        <div className="text-center mb-8 animate-slide-up">
          <div className="mx-auto mb-4 h-28 w-28 overflow-hidden rounded-squircle border border-emerald-100 bg-white p-1 shadow-xl shadow-emerald-100/30">
            <Avatar
              name={currentUser.displayName}
              src={currentUser.photoURL}
              className="h-full w-full rounded-[1.2rem]"
              textClassName="text-3xl"
            />
          </div>
          <h1 className="text-3xl font-black text-realgreen tracking-tight" style={{ fontFamily: 'Poppins, sans-serif' }}>
            {currentUser.displayName?.trim() || 'Foodie'}
          </h1>
          <p className="mt-2 text-sm font-medium text-slate-400">Foodie-Mitglied</p>
        </div>

        {/* Stats grid */}
        {isLoading ? (
          <div className="flex justify-center py-10 mb-8">
            <Loader2 size={28} className="animate-spin text-realgreen" />
          </div>
        ) : loadError ? (
          <div className="mb-8 rounded-squircle border border-red-100 bg-white px-5 py-8 text-center shadow-sm" role="alert">
            <p className="text-sm font-medium text-red-600">{loadError}</p>
            <button
              type="button"
              onClick={() => setReloadKey((key) => key + 1)}
              className="mt-4 inline-flex items-center gap-2 rounded-squircle border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-realgreen transition-all hover:border-emerald-300 hover:bg-emerald-100/80"
            >
              <RefreshCw size={15} strokeWidth={2} />
              Nochmal versuchen
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 auto-rows-[118px] gap-4 mb-8 animate-slide-up-delay-1">
            {/* Large tile — review count */}
            <div className="row-span-2 rounded-squircle bg-white p-5 shadow-sm border border-slate-100 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-500">Meine Bewertungen</span>
                <Star size={18} className="text-realorange" />
              </div>
              <div>
                <p className="text-4xl font-black text-slate-900 tracking-tight">{reviewCount}</p>
                <p className="mt-2 text-sm text-slate-400">
                  {reviewCount === 0
                    ? 'Noch nichts bewertet – starte jetzt!'
                    : 'Dein letzter Eindruck bleibt hier nicht verborgen.'}
                </p>
              </div>
            </div>

            {/* Hypes tile — reviews with 4 or 5 stars */}
            <div className="row-span-2 rounded-squircle bg-white p-5 shadow-sm border border-slate-100 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-500">Hypes</span>
                <Flame size={18} className="text-realorange" />
              </div>
              <div>
                <p className="text-4xl font-black text-slate-900 tracking-tight">{hypeCount}</p>
                <p className="mt-2 text-sm text-slate-400">Bewertungen mit 4 oder 5 Sternen.</p>
              </div>
            </div>
          </div>
        )}

        {/* Recent reviews */}
        <section className="animate-slide-up-delay-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-slate-900" style={{ fontFamily: 'Poppins, sans-serif' }}>
              Zuletzt bewertet
            </h2>
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-300">Verlauf</span>
          </div>

          {isLoading || loadError ? null : recentReviews.length === 0 ? (
            <div className="rounded-squircle border border-slate-200/70 bg-white px-5 py-8 text-center text-sm text-slate-400 shadow-sm">
              Noch keine Bewertungen. Scanne dein erstes Produkt! 🛒
            </div>
          ) : (
            <div className="space-y-3">
              {recentReviews.map((review) => (
                <button
                  key={review.id}
                  type="button"
                  onClick={() => setDetailProduct({
                    id: review.productId,
                    name: review.productName || 'Unbekanntes Produkt',
                    brand: review.brand || '',
                    image: review.image || '',
                    category: review.category || '',
                    price: review.price ?? null,
                  })}
                  className="w-full rounded-squircle bg-white px-4 py-4 shadow-sm border border-slate-100 flex items-center justify-between gap-4 text-left"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900">{review.productName}</p>
                    <p className="mt-1 text-xs text-slate-400">{review.store || '—'}</p>
                  </div>
                  <div className="flex-shrink-0">
                    <StarRating rating={review.rating} size={14} strokeWidth={1.8} activeClass="fill-realorange text-realorange" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Footer actions */}
        <section className="mt-8 border-t border-slate-200 pt-5 animate-slide-up-delay-3">
          <HiddenUsersSection />

          <button
            type="button"
            onClick={() => setLegalPage(LEGAL_PAGES.communityRules)}
            className="mt-2 w-full flex items-center gap-3 rounded-squircle px-4 py-3 text-left text-sm font-medium text-slate-500 transition-colors hover:bg-slate-50"
          >
            <FileText size={16} className="text-slate-400" />
            <span>Nutzungsregeln</span>
          </button>

          <button
            type="button"
            onClick={() => setLegalPage(LEGAL_PAGES.privacy)}
            className="mt-2 w-full flex items-center gap-3 rounded-squircle px-4 py-3 text-left text-sm font-medium text-slate-500 transition-colors hover:bg-slate-50"
          >
            <ShieldCheck size={16} className="text-slate-400" />
            <span>Datenschutz &amp; Impressum</span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="mt-2 w-full flex items-center gap-3 rounded-squircle px-4 py-3 text-left text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <LogOut size={16} className="text-slate-500" />
            <span>{isLoggingOut ? 'Abmelden …' : 'Abmelden'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsDeleteConfirmOpen(true)}
            disabled={isDeleting}
            className="mt-2 w-full flex items-center gap-3 rounded-squircle px-4 py-3 text-left text-sm font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Trash2 size={16} className="text-red-500" />
            <span>{isDeleting ? 'Konto wird gelöscht …' : 'Konto löschen'}</span>
          </button>

          {deleteError && (
            <p className="mt-2 rounded-squircle border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600" role="alert">
              {deleteError}
            </p>
          )}
        </section>

      </div>

      <ProductDetailModal
        isOpen={Boolean(detailProduct)}
        product={detailProduct}
        onClose={() => setDetailProduct(null)}
      />

      <DatenschutzModal
        isOpen={Boolean(legalPage)}
        initialPage={legalPage ?? undefined}
        onClose={() => setLegalPage(null)}
      />

      <ConfirmModal
        isOpen={isDeleteConfirmOpen}
        title="Konto wirklich löschen?"
        message="Dein Konto und alle deine Bewertungen werden endgültig gelöscht. Das lässt sich nicht rückgängig machen."
        confirmLabel="Endgültig löschen"
        danger
        onConfirm={handleDeleteConfirmed}
        onCancel={() => setIsDeleteConfirmOpen(false)}
      />
    </div>
  );
};
