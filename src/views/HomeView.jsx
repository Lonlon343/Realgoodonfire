import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Flame, ArrowRightLeft, Hamburger, LogIn, Search, Star, ThumbsDown, ThumbsUp, User, X } from 'lucide-react';
import { Avatar } from '../components/Avatar';
import { ProductDetailModal } from '../components/ProductDetailModal';
import { ConfirmModal } from '../components/ConfirmModal';
import { ReportModal } from '../components/ReportModal';
import { DupeActionsMenu } from '../components/ReviewActions';
import { ProductArtwork } from '../components/ProductArtwork';
import { StarRating } from '../components/StarRating';
import { useShop } from '../context/useShop';
import { useAuth } from '../context/useAuth';
import { REPORT_TARGETS } from '../services/payloads';
import { formatPriceDisplay, isDisplayablePrice } from '../utils/pricing';
import { formatTimeAgo } from '../utils/formatters';
import { useBackHandler } from '../utils/useBackHandler';

export const HomeView = ({ onTabChange, initialDetailProduct, onInitialDetailConsumed }) => {
  const {
    loadHomeData,
    trendingProducts,
    newestProducts,
    subscribeTopDupes,
    topDupes,
    recentReviews,
    isLoadingHome,
    voteOnDupe,
    searchProducts,
  } = useShop();
  const { currentUser: user, authLoading, logout, setIsLoginModalOpen, clearAuthError, requireAuth } = useAuth();
  const [votingState, setVotingState] = useState({});
  const [voteErrors, setVoteErrors] = useState({});
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [detailProduct, setDetailProduct] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [reportTarget, setReportTarget] = useState(null);
  const [reportedDupeIds, setReportedDupeIds] = useState([]);
  const [reportToast, setReportToast] = useState('');
  const searchTimeoutRef = useRef(null);
  const dupeCardRefs = useRef(new Map());
  const previousDupePositions = useRef(new Map());

  const visibleDupes = topDupes.filter((dupe) => !reportedDupeIds.includes(dupe.id));

  const handleReported = ({ id }) => {
    setReportedDupeIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setReportToast('Danke für deine Meldung. Wir prüfen das.');
  };

  useEffect(() => {
    if (!reportToast) return undefined;
    const timeoutId = window.setTimeout(() => setReportToast(''), 3500);
    return () => window.clearTimeout(timeoutId);
  }, [reportToast]);

  // Single load on mount: trending + newest + recent reviews
  useEffect(() => {
    loadHomeData();
  }, [loadHomeData]);

  // Real-time listener for dupe votes/ranking changes
  useEffect(() => {
    const unsubscribe = subscribeTopDupes?.();
    return () => { unsubscribe?.(); };
  }, [subscribeTopDupes]);

  useEffect(() => {
    if (initialDetailProduct) {
      setDetailProduct(initialDetailProduct);
      onInitialDetailConsumed?.();
    }
  }, [initialDetailProduct, onInitialDetailConsumed]);

  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    // Set to false once a newer query is typed, so an older answer is dropped.
    let isCurrentQuery = true;

    setIsSearching(true);
    searchTimeoutRef.current = setTimeout(async () => {
      try {
        const results = await searchProducts(trimmed);
        if (isCurrentQuery) setSearchResults(results);
      } catch (error) {
        console.error('Suchfehler:', error);
        if (isCurrentQuery) setSearchResults([]);
      } finally {
        if (isCurrentQuery) setIsSearching(false);
      }
    }, 300);

    return () => {
      isCurrentQuery = false;
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchQuery, searchProducts]);

  useLayoutEffect(() => {
    const nextPositions = new Map();

    topDupes.forEach((dupe) => {
      const cardElement = dupeCardRefs.current.get(dupe.id);

      if (!cardElement) {
        return;
      }

      const nextRect = cardElement.getBoundingClientRect();
      const previousRect = previousDupePositions.current.get(dupe.id);

      nextPositions.set(dupe.id, nextRect);

      if (!previousRect) {
        return;
      }

      const deltaY = previousRect.top - nextRect.top;

      if (Math.abs(deltaY) < 1 || typeof cardElement.animate !== 'function') {
        return;
      }

      cardElement.animate(
        [
          {
            transform: `translateY(${deltaY}px) scale(0.985)`,
            boxShadow: '0 22px 40px rgba(255, 90, 69, 0.12)',
          },
          {
            transform: 'translateY(0) scale(1)',
            boxShadow: 'inset 0px 2px 4px rgba(0,0,0,0.02)',
          },
        ],
        {
          duration: 420,
          easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
        }
      );
    });

    previousDupePositions.current = nextPositions;
  }, [topDupes]);


  const getReviewPreview = (comment) => {
    const trimmedComment = comment?.trim() || '';

    if (!trimmedComment) {
      return 'Noch ohne Kommentar.';
    }

    return trimmedComment.length > 60
      ? `${trimmedComment.slice(0, 60).trim()} …`
      : trimmedComment;
  };


  const getVoteButtonClasses = (type, isActive, isBusy) => {
    const activeClasses = type === 'up'
      ? 'border-accent-muted bg-accent-soft text-accent-strong'
      : 'border-slate-300 bg-slate-100 text-slate-700';
    const idleClasses = type === 'up'
      ? 'border-transparent text-slate-500 hover:border-accent-muted hover:bg-accent-soft/80 hover:text-accent-strong'
      : 'border-transparent text-slate-500 hover:border-slate-300 hover:bg-slate-100/80 hover:text-slate-700';

    return [
      'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors',
      isActive ? activeClasses : idleClasses,
      isBusy ? 'cursor-wait opacity-60' : '',
    ].join(' ');
  };

  const showVoteError = (dupeId, message) => {
    setVoteErrors((prev) => ({ ...prev, [dupeId]: message }));
    setTimeout(() => {
      setVoteErrors((prev) => {
        const next = { ...prev };
        delete next[dupeId];
        return next;
      });
    }, 4000);
  };

  const handleDupeVote = (dupeId, type) => {
    requireAuth(async () => {
      if (votingState[dupeId]) return;

      setVotingState((prev) => ({ ...prev, [dupeId]: type }));

      try {
        await voteOnDupe(dupeId, type);
      } catch (error) {
        console.error('Fehler beim Dupe-Vote:', error);
        const isPermissionError = error?.code === 'permission-denied';
        showVoteError(
          dupeId,
          isPermissionError
            ? 'Bitte melde dich an, um abzustimmen.'
            : 'Dein Vote konnte nicht gespeichert werden.'
        );
      } finally {
        setVotingState((prev) => {
          const next = { ...prev };
          delete next[dupeId];
          return next;
        });
      }
    });
  };

  const openProductDetail = (product) => {
    if (!product?.id) {
      return;
    }

    setDetailProduct(product);
  };

  const closeProductDetail = () => {
    setDetailProduct(null);
  };

  const buildReviewProduct = (review) => ({
    id: review.productId,
    name: review.productName || 'Unbekanntes Produkt',
    brand: review.brand || '',
    image: review.image || '',
    category: review.category || '',
    price: review.price ?? null,
    store: review.store || null,
  });

  const buildDupeProduct = (item, type) => type === 'original'
    ? {
        id: item.originalId,
        name: item.originalName || 'Unbekanntes Produkt',
        brand: item.originalBrand || '',
        image: item.originalImage || '',
        category: item.originalCategory || '',
        price: item.originalPrice ?? null,
      }
    : {
        id: item.dupeId,
        name: item.dupeName || 'Unbekanntes Produkt',
        brand: item.dupeBrand || '',
        image: item.dupeImage || '',
        category: item.dupeCategory || '',
        price: item.dupePrice ?? null,
      };

  const renderPrice = (price, toneClassName) => {
    const hasPrice = isDisplayablePrice(price);

    return (
      <span className={[
        'text-sm font-bold',
        hasPrice ? toneClassName : 'text-slate-400',
      ].join(' ')}>
        {formatPriceDisplay(price)}
      </span>
    );
  };

  const setDupeCardRef = (dupeId, node) => {
    if (node) {
      dupeCardRefs.current.set(dupeId, node);
      return;
    }

    dupeCardRefs.current.delete(dupeId);
    previousDupePositions.current.delete(dupeId);
  };

  const renderNewestSkeletons = () => (
    <div className="grid grid-cols-2 gap-4">
      {Array.from({ length: 4 }).map((_, index) => (
        <div key={`newest-skeleton-${index}`} className="squircle overflow-hidden border border-slate-100/70 bg-white shadow-sm animate-pulse">
          <div className="h-36 bg-slate-100" />
          <div className="space-y-3 p-3.5">
            <div className="h-4 rounded-full bg-slate-100" />
            <div className="flex items-center justify-between gap-2">
              <div className="h-4 w-16 rounded-full bg-slate-100" />
              <div className="h-4 w-14 rounded-full bg-slate-100" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );

  const renderDupeSkeletons = () => (
    <div className="space-y-4">
      {Array.from({ length: 2 }).map((_, index) => (
        <div key={`dupe-skeleton-${index}`} className="squircle border border-slate-200/50 bg-[#F3F4F6] p-5 animate-pulse">
          <div className="mb-6 flex items-center justify-between relative">
            <div className="flex w-2/5 flex-col items-center">
              <div className="mb-2 h-[72px] w-[72px] rounded-[1.1rem] bg-white" />
              <div className="mb-1 h-3 w-14 rounded-full bg-slate-200" />
              <div className="mb-1 h-4 w-20 rounded-full bg-slate-200" />
              <div className="h-4 w-12 rounded-full bg-slate-200" />
            </div>
            <div className="absolute left-1/2 top-4 flex -translate-x-1/2 flex-col items-center">
              <div className="mb-2 h-5 w-5 rounded-full bg-slate-200" />
              <div className="h-4 w-14 rounded-full bg-slate-200" />
            </div>
            <div className="flex w-2/5 flex-col items-center">
              <div className="mb-2 h-[72px] w-[72px] rounded-[1.1rem] bg-white" />
              <div className="mb-1 h-3 w-16 rounded-full bg-slate-200" />
              <div className="mb-1 h-4 w-20 rounded-full bg-slate-200" />
              <div className="h-4 w-12 rounded-full bg-slate-200" />
            </div>
          </div>

          <div className="squircle flex items-center justify-between bg-white px-5 py-3.5 shadow-sm">
            <div className="space-y-2">
              <div className="h-3 w-24 rounded-full bg-slate-100" />
              <div className="h-4 w-20 rounded-full bg-slate-100" />
            </div>
            <div className="space-y-2 text-right">
              <div className="h-4 w-12 rounded-full bg-slate-100" />
              <div className="h-3 w-16 rounded-full bg-slate-100" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );

  const renderRecentReviewSkeletons = () => (
    <div className="space-y-4">
      {Array.from({ length: 2 }).map((_, index) => (
        <div
          key={`recent-review-skeleton-${index}`}
          className="squircle border border-slate-100 bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)] animate-pulse"
        >
          <div className="flex gap-4">
            <div className="h-12 w-12 rounded-full bg-slate-100 shrink-0" />
            <div className="flex-1 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="h-4 w-28 rounded-full bg-slate-100" />
                <div className="h-3 w-14 rounded-full bg-slate-100" />
              </div>
              <div className="h-3 w-32 rounded-full bg-slate-100" />
              <div className="h-4 w-20 rounded-full bg-slate-100" />
              <div className="h-4 w-full rounded-full bg-slate-100" />
              <div className="h-4 w-4/5 rounded-full bg-slate-100" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );

  const handleHeaderAuthClick = () => {
    if (!user) {
      clearAuthError();
      setIsLoginModalOpen(true);
      return;
    }
    setShowLogoutModal(true);
  };

  // The result list covers the page from two characters on; back clears the
  // search like its X button.
  useBackHandler(searchQuery.trim().length >= 2, () => {
    setSearchQuery('');
    setSearchResults([]);
  });

  const greetingName = user?.displayName?.trim().split(/\s+/)[0] || 'Foodie';

  const handleWriteReviewFromDetail = () => {
    setDetailProduct(null);
    onTabChange('rate');
  };

  return (
    <div className="pb-32 bg-[#FDFDFD] font-sans antialiased min-h-screen">

      {/* Header Area */}
      <div className="relative z-10 bg-brand-fade px-5 pt-safe-8 animate-slide-up">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-3">
            <img src="/icons/logo-160.png" alt="" aria-hidden="true" width="80" height="80" className="h-20 w-20" />
            <h1 className="text-3xl font-black text-brand-strong tracking-tight italic" style={{ fontFamily: 'Poppins, sans-serif' }}>
              RealGood
            </h1>
          </div>
          {authLoading ? (
            <div className="h-11 w-11 squircle bg-slate-100 animate-pulse" aria-hidden="true" />
          ) : !user ? (
            <button
              type="button"
              onClick={handleHeaderAuthClick}
              className="rounded-squircle border border-brand-muted bg-white px-4 py-2 text-sm font-semibold text-brand-strong shadow-sm transition-all hover:border-brand hover:shadow-md"
            >
              Login
            </button>
          ) : (
            <button
              type="button"
              onClick={handleHeaderAuthClick}
              className="w-11 h-11 overflow-hidden squircle border border-brand-muted bg-white shadow-sm transition-all hover:border-brand hover:shadow-md"
              aria-label="Profil und Abmelden"
            >
              <Avatar
                name={user.displayName}
                src={user.photoURL}
                className="h-full w-full"
              />
            </button>
          )}
        </div>

        <h2 className="text-2xl font-bold text-slate-900 leading-tight mb-2" style={{ fontFamily: 'Poppins, sans-serif' }}>
          Moin, {greetingName}! <Hamburger size={26} className="inline-block align-middle animate-pulse-gentle text-brand" strokeWidth={1.8} />
        </h2>
        <p className="text-slate-600 text-sm mb-6 font-medium">
          Entdecke die besten Snacks in deiner Stadt.
        </p>

        {/* Search Bar */}
        <div className="relative mb-6">
          <div className="relative">
            <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Produkt suchen …"
              aria-label="Produkt suchen"
              className="w-full rounded-2xl border border-slate-200 bg-white py-3 pl-10 pr-10 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-accent-mid focus:outline-none focus:ring-2 focus:ring-accent-muted transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => { setSearchQuery(''); setSearchResults([]); }}
                aria-label="Suche leeren"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
              >
                <X size={16} />
              </button>
            )}
          </div>

          {searchQuery.trim().length >= 2 && (
            <div className="absolute inset-x-0 top-full z-30 mt-1.5 rounded-2xl border border-slate-200 bg-white shadow-lg overflow-hidden max-h-80 overflow-y-auto">
              {isSearching ? (
                <div className="flex items-center justify-center py-6">
                  <div className="animate-spin rounded-full h-5 w-5 border-2 border-accent-mid border-t-transparent" />
                </div>
              ) : searchResults.length === 0 ? (
                <div className="px-4 py-6 text-center text-sm text-slate-400">
                  Kein Produkt gefunden.
                </div>
              ) : (
                searchResults.map((product) => (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => { openProductDetail(product); setSearchQuery(''); setSearchResults([]); }}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 active:bg-slate-100"
                  >
                    <div className="h-10 w-10 shrink-0 rounded-xl overflow-hidden bg-slate-100">
                      <ProductArtwork
                        src={product.image}
                        alt={product.name}
                        name={product.name}
                        brand={product.brand}
                        category={product.category}
                        variant="compact"
                        className="h-full w-full"
                        imageClassName="h-full w-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900">{product.name}</p>
                      <p className="truncate text-xs text-slate-400">{[product.brand, product.category].filter(Boolean).join(' · ')}</p>
                    </div>
                    {product.averageRating > 0 && (
                      <div className="flex items-center gap-1 text-xs font-semibold text-brand-strong">
                        <Star size={12} className="fill-brand text-brand-strong" />
                        {product.averageRating.toFixed(1)}
                      </div>
                    )}
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* Login Action Area */}
        {authLoading ? (
          <div className="w-full h-[54px] squircle bg-slate-100 mb-8 animate-pulse" aria-hidden="true" />
        ) : !user ? (
          <button
            type="button"
            onClick={() => {
              clearAuthError();
              setIsLoginModalOpen(true);
            }}
            className="w-full squircle bg-white border-2 border-slate-200 shadow-sm py-3.5 mb-8 flex justify-center items-center gap-3 transition-all hover:shadow-md hover:border-slate-300 active:scale-95"
          >
            <LogIn size={20} className="text-brand-strong" aria-hidden="true" />
            <span className="font-semibold tracking-wide text-slate-800 text-sm">Einloggen oder registrieren</span>
          </button>
        ) : (
          <button type="button" onClick={() => onTabChange('profile')} className="w-full squircle bg-white border-2 border-slate-200 shadow-sm py-3.5 mb-8 flex justify-center items-center gap-3 transition-all hover:shadow-md hover:border-slate-300 active:scale-95">
            <User size={18} className="text-brand-strong" />
            <span className="font-semibold tracking-wide text-slate-800 text-sm">Zu deinem Profil</span>
          </button>
        )}
      </div>

      {/* Hero Section: Hype Radar */}
      <div className="px-5 mt-10 mb-10 animate-slide-up-delay-1">
        <div className="flex justify-between items-end mb-4">
          <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2" style={{ fontFamily: 'Poppins, sans-serif' }}>
            Hype Radar <Flame size={20} className="text-brand fill-brand" />
          </h3>
          <button
            type="button"
            onClick={() => onTabChange('hype')}
            className="text-brand-strong text-[13px] font-semibold hover:text-brand-deep transition-colors hover:underline"
          >
            Alle ansehen
          </button>
        </div>

        <div className="flex overflow-x-auto gap-4 pb-4 scrollbar-hide -mx-5 px-5">
          {isLoadingHome ? (
            <div className="w-full flex justify-center py-10">
              <div className="animate-spin rounded-full h-8 w-8 border-2 border-accent-mid border-t-transparent"></div>
            </div>
          ) : trendingProducts.length === 0 ? (
            <p className="text-slate-500 text-sm w-full text-center py-10">Noch keine Trends vorhanden.</p>
          ) : (
            trendingProducts.slice(0, 5).map(product => (
              <button 
                key={product.id}
                type="button"
                onClick={() => openProductDetail(product)}
                className="relative w-64 h-80 flex-shrink-0 squircle overflow-hidden shadow-[0_8px_30px_rgb(0,0,0,0.08)] group transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_15px_40px_rgba(255,90,69,0.15)] shimmer-bg bg-stone-100 text-left"
              >
                <div className="absolute inset-0 flex items-center justify-center p-5 pb-24">
                  <ProductArtwork
                    src={product.image}
                    alt={product.name}
                    name={product.name}
                    brand={product.brand}
                    category={product.category}
                    variant="hero"
                    className="h-full w-full"
                    imageClassName="max-h-full max-w-full object-contain drop-shadow-[0_16px_28px_rgba(0,0,0,0.22)] transition-transform duration-700 ease-out group-hover:scale-[1.02]"
                  />
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent"></div>

                <div className="absolute inset-x-0 bottom-0 p-5 flex flex-col justify-end">
                  <div className="bg-brand text-ink text-[10px] font-bold px-3 py-1 rounded-full self-start mb-2.5 uppercase tracking-widest glow-brand">
                    AKTUELL IM TREND
                  </div>
                  <h4 className="text-white text-[22px] font-bold leading-tight mb-2" style={{ fontFamily: 'Poppins, sans-serif' }}>
                    {product.name}
                  </h4>
                  <div className="flex items-center text-brand text-xs font-semibold">
                    <Flame size={14} className="fill-brand mr-1.5" />
                    {product.reviewCount || 1} Hypes
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Neu im Regal Section */}
      <div className="px-5 mb-10 animate-slide-up-delay-2">
        <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2 mb-4" style={{ fontFamily: 'Poppins, sans-serif' }}>
          Neu im Regal <span className="bg-brand-soft text-brand-deep text-[10px] uppercase font-bold px-1.5 py-0.5 rounded ml-1 tracking-wider animate-pulse">🆕</span>
        </h3>

        {isLoadingHome ? renderNewestSkeletons() : newestProducts.length > 0 ? (
          <div className="grid grid-cols-2 gap-4">
            {newestProducts.map((product) => (
              <button
                key={product.id}
                type="button"
                onClick={() => openProductDetail(product)}
                className="w-full squircle bg-white shadow-sm border border-slate-100/60 overflow-hidden group hover:shadow-md transition-shadow text-left"
              >
                <div className="h-36 bg-[#F5F2EF] relative p-4 flex items-center justify-center shimmer-bg overflow-hidden">
                  <ProductArtwork
                    src={product.image}
                    alt={product.name}
                    name={product.name}
                    brand={product.brand}
                    category={product.category}
                    variant="card"
                    className="h-full w-full"
                    imageClassName="max-h-full max-w-full object-contain filter drop-shadow-sm transition-transform duration-500 group-hover:scale-[1.02]"
                  />
                </div>
                <div className="p-3.5">
                  <h4 className="font-semibold text-slate-900 text-sm mb-1.5 line-clamp-2 min-h-[2.5rem]">{product.name}</h4>
                  <div className="flex justify-between items-center gap-2">
                    <span className="truncate text-[10px] font-bold text-brand-deep bg-brand-soft px-2 py-0.5 rounded-sm uppercase">
                      {product.brand || product.category || 'RealGood'}
                    </span>
                    <span className="text-[10px] text-slate-400 font-medium whitespace-nowrap">
                      {formatTimeAgo(product.createdAt)}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="squircle border border-slate-200/70 bg-white px-5 py-8 text-center text-sm text-slate-400 shadow-sm">
            Noch keine neuen Produkte gefunden.
          </div>
        )}
      </div>

      {/* Dupe Alarm Section */}
      <div className="px-5 mb-10 animate-slide-up-delay-3">
        <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2 mb-4" style={{ fontFamily: 'Poppins, sans-serif' }}>
          Dupe Alarm
        </h3>

        {isLoadingHome ? renderDupeSkeletons() : visibleDupes.length > 0 ? (
          <div className="space-y-4">
            {visibleDupes.map((item) => {
              const hasPriceComparison = isDisplayablePrice(item.originalPrice) && isDisplayablePrice(item.dupePrice);

              return (
                <div
                  key={item.id}
                  ref={(node) => setDupeCardRef(item.id, node)}
                  className="relative squircle bg-[#F3F4F6] p-5 shadow-[inset_0px_2px_4px_rgba(0,0,0,0.02)] border border-slate-200/50 will-change-transform"
                >
                <DupeActionsMenu
                  onReport={user && item.createdBy !== user.uid
                    ? () => setReportTarget({ type: REPORT_TARGETS.DUPE, id: item.id })
                    : null}
                />
                <div className="flex items-center justify-between mb-6 relative">
                  <div className="flex flex-col items-center w-2/5">
                      <button
                        type="button"
                        onClick={() => openProductDetail(buildDupeProduct(item, 'original'))}
                        className="flex flex-col items-center text-center"
                      >
                        <div className="w-[72px] h-[72px] bg-white squircle shadow-sm flex items-center justify-center mb-2 p-1.5 overflow-hidden transition-transform hover:scale-[1.02]">
                          <ProductArtwork
                            src={item.originalImage}
                            alt={item.originalName}
                            name={item.originalName}
                            brand={item.originalBrand}
                            category={item.originalCategory}
                            variant="card"
                            className="h-full w-full rounded-[14px]"
                            imageClassName="h-full w-full object-contain rounded-[14px]"
                          />
                        </div>
                        <span className="text-[9px] text-slate-500 uppercase tracking-widest font-semibold mb-1">ORIGINAL</span>
                        <span className="text-[13px] font-bold text-slate-800 text-center line-clamp-2">{item.originalName}</span>
                      </button>
                    <span className="mt-0.5">{renderPrice(item.originalPrice, 'text-red-500')}</span>
                  </div>

                  <div className="flex flex-col items-center justify-center absolute left-1/2 transform -translate-x-1/2 top-4">
                    <ArrowRightLeft size={18} className="text-accent-mid mb-1" strokeWidth={2.5} />
                    <span className="border border-accent-muted bg-accent-soft text-accent-strong text-[8px] font-black uppercase px-2.5 py-0.5 rounded-full tracking-widest">
                      MATCH
                    </span>
                  </div>

                  <div className="flex flex-col items-center w-2/5">
                    <button
                      type="button"
                      onClick={() => openProductDetail(buildDupeProduct(item, 'dupe'))}
                      className="flex flex-col items-center text-center"
                    >
                      <div className="w-[72px] h-[72px] bg-white squircle shadow-sm flex items-center justify-center mb-2 p-1.5 overflow-hidden transition-transform hover:scale-[1.02]">
                        <ProductArtwork
                          src={item.dupeImage}
                          alt={item.dupeName}
                          name={item.dupeName}
                          brand={item.dupeBrand}
                          category={item.dupeCategory}
                          variant="card"
                          className="h-full w-full rounded-[14px]"
                          imageClassName="h-full w-full object-contain rounded-[14px]"
                        />
                      </div>
                      <span className="text-[9px] text-accent-strong uppercase tracking-widest font-bold mb-1">BESTER DUPE</span>
                      <span className="text-[13px] font-bold text-slate-800 text-center line-clamp-2">{item.dupeName}</span>
                    </button>
                    <span className="mt-0.5">{renderPrice(item.dupePrice, 'text-accent-strong')}</span>
                  </div>
                </div>

                <div className="bg-white squircle py-3.5 px-5 flex justify-between items-center gap-4 shadow-sm">
                  <div className="flex flex-col">
                    <span className="text-[11px] text-slate-500 font-medium mb-1">Preisvorteil:</span>
                    <span className={`text-sm font-bold ${hasPriceComparison ? 'text-accent-strong' : 'text-slate-900'}`}>
                      {hasPriceComparison
                        ? `${Math.max(0, Math.round(item.priceSavingsPercentage || 0))}% günstiger`
                        : 'Preisvergleich fehlt'}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex flex-col items-end animate-pop-in">
                      <span className="text-accent-strong font-bold text-[15px] leading-tight">{Math.round(item.matchScore || 0)}%</span>
                      <span className="text-[10px] text-accent-strong font-semibold tracking-wide">identisch</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label={`${item.dupeName} positiv bewerten`}
                        onClick={() => handleDupeVote(item.id, 'up')}
                        disabled={Boolean(votingState[item.id])}
                        className={getVoteButtonClasses('up', item.userVotes?.[user?.uid] === 'up', Boolean(votingState[item.id]))}
                      >
                        <ThumbsUp size={14} className={item.userVotes?.[user?.uid] === 'up' ? 'fill-current' : ''} />
                        <span>{item.votes?.up || 0}</span>
                      </button>
                      <button
                        type="button"
                        aria-label={`${item.dupeName} negativ bewerten`}
                        onClick={() => handleDupeVote(item.id, 'down')}
                        disabled={Boolean(votingState[item.id])}
                        className={getVoteButtonClasses('down', item.userVotes?.[user?.uid] === 'down', Boolean(votingState[item.id]))}
                      >
                        <ThumbsDown size={14} className={item.userVotes?.[user?.uid] === 'down' ? 'fill-current' : ''} />
                        <span>{item.votes?.down || 0}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {voteErrors[item.id] && (
                  <div className="mt-2 rounded-squircle border border-red-100 bg-red-50 px-3 py-2 text-xs font-medium text-red-600">
                    {voteErrors[item.id]}
                  </div>
                )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="squircle border border-slate-200/70 bg-white px-5 py-8 text-center text-sm text-slate-400 shadow-sm">
            Noch keine Dupes gefunden – scanne ein Produkt!
          </div>
        )}
      </div>

      {/* Social Section: Gerade gesnackt */}
      <div className="px-5 mb-6 animate-slide-up-delay-3">
        <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2 mb-4" style={{ fontFamily: 'Poppins, sans-serif' }}>
          Gerade gesnackt 💬
        </h3>

        {isLoadingHome ? renderRecentReviewSkeletons() : recentReviews.length > 0 ? (
          <div className="space-y-4">
            {recentReviews.map((review, index) => (
              <button
                key={review.id}
                type="button"
                onClick={() => openProductDetail(buildReviewProduct(review))}
                className="w-full squircle bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)] border border-slate-100 flex gap-4 text-left transition-all hover:border-brand-muted group animate-pop-in"
                style={{ animationDelay: `${index * 80}ms` }}
              >
                <div className="w-12 h-12 rounded-full p-[2px] border-[2.5px] border-brand-soft/0 group-hover:border-brand/30 transition-colors flex-shrink-0 shimmer-bg shrink-0">
                  <Avatar
                    name={review.userName}
                    src={review.userAvatar}
                    className="w-full h-full rounded-full"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="mb-1.5 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="truncate font-bold text-slate-900 text-sm tracking-tight">
                          {review.userName || 'Foodie'}
                        </span>
                        <StarRating rating={review.rating} size={14} strokeWidth={1.5} />
                      </div>
                      <p className="truncate text-[11px] font-medium uppercase tracking-wide text-slate-400">
                        {review.productName || 'Unbekanntes Produkt'}
                      </p>
                    </div>
                    <span className="whitespace-nowrap text-[11px] font-medium text-slate-400">
                      {formatTimeAgo(review.createdAt)}
                    </span>
                  </div>
                  <p className="text-slate-600 text-[13px] italic leading-relaxed">
                    „{getReviewPreview(review.comment)}“
                  </p>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="squircle border border-slate-200/70 bg-white px-5 py-8 text-center text-sm text-slate-400 shadow-sm">
            Noch ist es ruhig hier. Schnapp dir den Scanner und mach den Anfang! 🍔
          </div>
        )}
      </div>

      <ProductDetailModal
        isOpen={Boolean(detailProduct)}
        product={detailProduct}
        onClose={closeProductDetail}
        onWriteReview={handleWriteReviewFromDetail}
      />

      <ConfirmModal
        isOpen={showLogoutModal}
        title="Abmelden?"
        message="Du wirst aus deinem Foodie-Konto ausgeloggt."
        confirmLabel="Abmelden"
        cancelLabel="Abbrechen"
        danger
        onConfirm={async () => {
          setShowLogoutModal(false);
          await logout();
        }}
        onCancel={() => setShowLogoutModal(false)}
      />

      <ReportModal
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onReported={handleReported}
      />

      {reportToast ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-safe-24 z-[150] flex justify-center px-5" role="status">
          <div className="pointer-events-auto rounded-full bg-slate-900 px-5 py-3 text-sm font-medium text-white shadow-lg">
            {reportToast}
          </div>
        </div>
      ) : null}
    </div>
  );
};
