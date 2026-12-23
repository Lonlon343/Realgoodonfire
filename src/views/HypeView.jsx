import { useState, useEffect, useCallback, useRef } from 'react';
import { Archive, ChevronRight, CupSoda, Flame, Loader2, PackageOpen, Popcorn, RefreshCw, Snowflake } from 'lucide-react';
import { ProductArtwork } from '../components/ProductArtwork';
import { StoreFilterChips } from '../components/StoreFilterChips';
import { useShop } from '../context/useShop';
import { STORE_FILTERS } from '../data';

const CATEGORIES = [
  { name: 'Snacks',   Icon: Popcorn,   accent: 'from-amber-400 to-orange-500' },
  { name: 'Getränke', Icon: CupSoda,   accent: 'from-sky-400 to-blue-500' },
  { name: 'Kühlware', Icon: Snowflake, accent: 'from-cyan-400 to-teal-500' },
  { name: 'Vorrat',   Icon: Archive,   accent: 'from-stone-400 to-stone-600' },
];

const HYPE_LOAD_ERROR = 'Die Hype-Produkte konnten nicht geladen werden. Prüfe deine Verbindung.';
const HYPE_LOAD_MORE_ERROR = 'Weitere Produkte konnten nicht geladen werden.';

export const HypeView = () => {
  const { getHypeProducts } = useShop();

  const [activeCategory, setActiveCategory] = useState(null);
  const [activeStore, setActiveStore] = useState('Alle');
  const [hypeProducts, setHypeProducts] = useState([]);
  const [lastVisibleDoc, setLastVisibleDoc] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [loadMoreError, setLoadMoreError] = useState('');
  // Incremented for every fresh load; answers of older filters are ignored.
  const requestIdRef = useRef(0);

  // Fetch first page whenever category changes
  const fetchInitial = useCallback(async (cat, store) => {
    requestIdRef.current += 1;
    const requestId = requestIdRef.current;

    setIsLoading(true);
    setLoadError('');
    setLoadMoreError('');
    setHypeProducts([]);
    setLastVisibleDoc(null);
    setHasMore(true);
    try {
      const { docs, lastDoc } = await getHypeProducts(cat, null, store);
      if (requestId !== requestIdRef.current) return;
      setHypeProducts(docs);
      setLastVisibleDoc(lastDoc);
      if (docs.length < 10) setHasMore(false);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      console.error('Fehler beim Laden der Hype-Produkte:', err);
      setHasMore(false);
      setLoadError(HYPE_LOAD_ERROR);
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [getHypeProducts]);

  useEffect(() => {
    fetchInitial(activeCategory, activeStore);
  }, [activeCategory, activeStore, fetchInitial]);

  // Load next 10
  const loadMore = async () => {
    if (!lastVisibleDoc || isLoading) return;
    // A filter change starts a new request id; this answer is then dropped.
    const requestId = requestIdRef.current;
    setIsLoading(true);
    setLoadMoreError('');
    try {
      const { docs, lastDoc } = await getHypeProducts(activeCategory, lastVisibleDoc, activeStore);
      if (requestId !== requestIdRef.current) return;
      setHypeProducts((prev) => [...prev, ...docs]);
      setLastVisibleDoc(lastDoc);
      if (docs.length < 10) setHasMore(false);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      console.error('Fehler beim Nachladen:', err);
      setLoadMoreError(HYPE_LOAD_MORE_ERROR);
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  };

  const handleCategoryClick = (name) => {
    setActiveCategory((prev) => (prev === name ? null : name));
  };

  // ── Bento Grid Category Tiles ──
  const renderBentoGrid = () => {
    const [featured, wide, ...small] = CATEGORIES;
    // featured: tall left column (col-span-1 row-span-2)
    // wide:     top-right spanning 2 cols (col-span-2 row-span-1)
    // small:    bottom-right, 1 col each — fills 3×2 grid perfectly

    const activeRing = 'ring-3 ring-brand-strong ring-offset-2';

    return (
      <div className="grid grid-cols-3 grid-rows-2 gap-3 px-5 mb-8">
        {/* Tall featured tile — left column, both rows */}
        <button
          onClick={() => handleCategoryClick(featured.name)}
          className={`col-span-1 row-span-2 rounded-squircle bg-gradient-to-br ${featured.accent} relative overflow-hidden flex flex-col justify-end p-4 transition-all duration-300 shadow-lg
            ${activeCategory === featured.name ? `${activeRing} scale-[0.97]` : 'hover:scale-[0.98]'}`}
        >
          <featured.Icon size={52} strokeWidth={1.5} className="mb-2 text-slate-900 drop-shadow-lg" />
          <span className="text-slate-900 font-bold text-lg tracking-tight">{featured.name}</span>
          {activeCategory === featured.name && (
            <div className="absolute top-3 right-3 bg-white/30 backdrop-blur-sm rounded-full w-6 h-6 flex items-center justify-center">
              <Flame size={14} className="text-white" />
            </div>
          )}
        </button>

        {/* Wide tile — top right, spans 2 cols */}
        <button
          onClick={() => handleCategoryClick(wide.name)}
          className={`col-span-2 row-span-1 rounded-squircle bg-gradient-to-br ${wide.accent} relative overflow-hidden flex items-center gap-3 px-4 transition-all duration-300 shadow-md
            ${activeCategory === wide.name ? `${activeRing} scale-[0.97]` : 'hover:scale-[0.98]'}`}
        >
          <wide.Icon size={38} strokeWidth={1.5} className="text-slate-900 drop-shadow-lg" />
          <span className="text-slate-900 font-bold text-base tracking-tight">{wide.name}</span>
          {activeCategory === wide.name && (
            <div className="absolute top-2 right-2 bg-white/30 backdrop-blur-sm rounded-full w-6 h-6 flex items-center justify-center">
              <Flame size={14} className="text-white" />
            </div>
          )}
        </button>

        {/* Two compact tiles — bottom right */}
        {small.map((cat) => (
          <button
            key={cat.name}
            onClick={() => handleCategoryClick(cat.name)}
            className={`col-span-1 row-span-1 rounded-squircle bg-gradient-to-br ${cat.accent} relative overflow-hidden flex flex-col items-center justify-center p-2 transition-all duration-300 shadow-md
              ${activeCategory === cat.name ? `${activeRing} scale-[0.95]` : 'hover:scale-[0.97]'}`}
          >
            <cat.Icon size={26} strokeWidth={1.5} className="mb-1 text-slate-900 drop-shadow" />
            <span className="text-slate-900 font-semibold text-[11px] tracking-tight leading-tight text-center">{cat.name}</span>
            {activeCategory === cat.name && (
              <div className="absolute top-1.5 right-1.5 bg-white/30 backdrop-blur-sm rounded-full w-5 h-5 flex items-center justify-center">
                <Flame size={11} className="text-white" />
              </div>
            )}
          </button>
        ))}
      </div>
    );
  };

  // ── Product Card ──
  const renderProductCard = (product) => (
    <div
      key={product.id}
      className="bg-white rounded-squircle shadow-[0_2px_12px_rgba(0,0,0,0.06)] flex items-center gap-4 p-3 transition-transform hover:scale-[1.01]"
    >
      <ProductArtwork
        src={product.image}
        alt={product.name}
        name={product.name}
        brand={product.brand}
        category={product.category}
        variant="card"
        className="h-16 w-16 flex-shrink-0 rounded-squircle bg-realbg"
        imageClassName="h-full w-full rounded-squircle object-cover bg-realbg"
      />
      <div className="flex-1 min-w-0">
        <h3 className="font-semibold text-slate-900 text-sm truncate">{product.name}</h3>
        <p className="text-xs text-slate-400 truncate">{product.brand}</p>
        {activeStore !== 'Alle' ? (
          <span className="mt-2 inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600">
            {activeStore}
          </span>
        ) : null}
      </div>
      <div className="flex flex-col items-center gap-0.5 pr-1 flex-shrink-0">
        <Flame size={18} className="text-brand" />
        <span className="text-xs font-bold text-slate-700">{product.reviewCount ?? 0}</span>
      </div>
    </div>
  );

  return (
    <div className="pb-32 bg-realbg font-sans antialiased min-h-screen">
      {/* Header */}
      <div className="px-5 pt-safe-8 mb-6 animate-slide-up">
        <div className="flex items-center gap-2 mb-1">
          <Flame size={22} className="text-brand" />
          <h1
            className="text-2xl font-black text-brand-strong tracking-tight"
            style={{ fontFamily: 'Poppins, sans-serif' }}
          >
            Hype Check
          </h1>
        </div>
        <p className="text-slate-500 text-sm font-medium">
          Die beliebtesten Produkte der Community.
        </p>
      </div>

      {/* Bento Category Filter */}
      {renderBentoGrid()}

      <div className="px-5 mb-6">
        <StoreFilterChips
          stores={STORE_FILTERS}
          activeStore={activeStore}
          onChange={setActiveStore}
        />
      </div>

      {/* Active filter pill */}
      {(activeCategory || activeStore !== 'Alle') && (
        <div className="px-5 mb-4 flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-400 font-medium">Filter:</span>
          {activeCategory ? (
            <button
              onClick={() => setActiveCategory(null)}
              className="inline-flex items-center gap-1 border border-accent-muted bg-accent-soft text-accent-strong text-xs font-semibold px-3 py-1 rounded-full transition-colors hover:bg-accent-muted/50"
            >
              {activeCategory}
              <span className="ml-1 text-[10px]">✕</span>
            </button>
          ) : null}
          {activeStore !== 'Alle' ? (
            <button
              onClick={() => setActiveStore('Alle')}
              className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-deep transition-colors hover:bg-brand-muted"
            >
              {activeStore}
              <span className="ml-1 text-[10px]">✕</span>
            </button>
          ) : null}
        </div>
      )}

      {/* Product List */}
      <div className="px-5 space-y-3">
        {hypeProducts.map(renderProductCard)}

        {isLoading && (
          <div className="flex justify-center py-8">
            <Loader2 size={28} className="text-accent-mid animate-spin" />
          </div>
        )}

        {!isLoading && loadError && (
          <div className="text-center py-16" role="alert">
            <p className="text-red-600 text-sm font-medium">{loadError}</p>
            <button
              type="button"
              onClick={() => fetchInitial(activeCategory, activeStore)}
              className="mt-4 inline-flex items-center gap-2 rounded-squircle border border-brand-muted bg-brand-soft px-4 py-2.5 text-sm font-semibold text-brand-deep transition-all hover:border-brand/50 hover:bg-brand-muted/60"
            >
              <RefreshCw size={15} strokeWidth={2} />
              Nochmal versuchen
            </button>
          </div>
        )}

        {!isLoading && !loadError && hypeProducts.length === 0 && (
          <div className="text-center py-16">
            <PackageOpen size={44} strokeWidth={1.3} className="mx-auto mb-3 text-slate-300" />
            <p className="text-slate-400 text-sm font-medium">
              Keine Hype-Produkte für diese Filter gefunden.
            </p>
            <p className="text-slate-300 text-xs mt-1">
              Ändere den Supermarkt oder die Kategorie, um mehr Treffer zu sehen.
            </p>
          </div>
        )}
      </div>

      {/* Load More */}
      {hasMore && hypeProducts.length > 0 && !isLoading && (
        <div className="px-5 mt-6">
          {loadMoreError ? (
            <p className="mb-2 text-center text-xs font-medium text-red-600" role="alert">{loadMoreError}</p>
          ) : null}
          <button
            type="button"
            onClick={loadMore}
            className="w-full bg-white border-2 border-slate-200 rounded-squircle py-3.5 text-sm font-semibold text-slate-800 shadow-sm flex items-center justify-center gap-2 transition-all hover:shadow-md hover:border-slate-300 active:scale-95"
          >
            {loadMoreError ? 'Nochmal versuchen' : 'Weitere laden'}
            <ChevronRight size={16} className="text-slate-600" />
          </button>
        </div>
      )}
    </div>
  );
};
