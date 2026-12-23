import { useEffect, useRef, useState } from 'react';
import { Star, ArrowLeft, Binoculars, Send } from 'lucide-react';
import { ProductArtwork } from '../components/ProductArtwork';
import { useShop } from '../context/useShop';
import { useAuth } from '../context/useAuth';
import { DupeSuggestModal } from '../components/DupeSuggestModal';
import {
  MAX_REALISTIC_PRICE_EUR,
  MAX_REALISTIC_PRICE_INPUT,
  PRICE_DECIMAL_MESSAGE,
  PRICE_VALIDATION_MESSAGE,
  isPriceInputFormatAllowed,
  normalizePriceInput,
  parsePriceValue,
  validateRealisticPrice,
} from '../utils/pricing';
import { getUserFacingErrorMessage } from '../utils/errorMessages';
import { openScanner } from '../utils/scannerAccess';

const STAR_LABELS = ['1 Stern', '2 Sterne', '3 Sterne', '4 Sterne', '5 Sterne'];

export const RatingView = ({ onTabChange, onReviewSubmitted }) => {
  const { currentProduct, addReview, searchProducts, stores } = useShop();
  const { currentUser, requireAuth } = useAuth();
  const [rating, setRating] = useState(0);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [comment, setComment] = useState('');
  const [price, setPrice] = useState('');
  const [store, setStore] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [priceError, setPriceError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [isDupeModalOpen, setIsDupeModalOpen] = useState(false);
  const redirectTimeoutRef = useRef(null);
  // A save that finishes after the user left this tab (tab bar or back button)
  // must not schedule the redirect any more; it would pull the user back.
  const isMountedRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (redirectTimeoutRef.current) {
        clearTimeout(redirectTimeoutRef.current);
      }
    };
  }, []);

  if (!currentProduct) {
    return (
      <div className="pb-24 px-4 pt-safe-8">
        <div className="text-center">
          <p className="text-red-600 font-bold mb-4">❌ Kein Produkt ausgewählt</p>
          <button
            onClick={() => openScanner(onTabChange, requireAuth)}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg font-bold hover:bg-blue-700"
          >
            Zurück zum Scanner
          </button>
        </div>
      </div>
    );
  }

  const draftPriceValidation = validateRealisticPrice(price, { allowEmpty: true });
  const dupeProductForModal = {
    ...currentProduct,
    price: draftPriceValidation.isValid && draftPriceValidation.parsed !== null
      ? draftPriceValidation.parsed
      : currentProduct.price,
  };

  const handleSubmit = async () => {
    if (success || isSubmitting) {
      return;
    }

    if (rating === 0) {
      setSubmitError('Bitte wähle zuerst eine Sternebewertung.');
      return;
    }

    const priceValidation = validateRealisticPrice(price, { allowEmpty: true });

    if (!priceValidation.isValid) {
      setPriceError(priceValidation.message);
      return;
    }

    const parsedPrice = priceValidation.parsed;

    setIsSubmitting(true);
    setPriceError('');
    setSubmitError('');

    try {
      const review = {
        productId: currentProduct.id,
        productName: currentProduct.name,
        brand: currentProduct.brand,
        image: currentProduct.image,
        rating,
        comment,
        price: parsedPrice,
        // No silent default: an unselected store is stored as null.
        store: store || null,
        date: new Date().toISOString(),
      };

      await addReview(review, currentUser);

      if (!isMountedRef.current) return;

      setSuccess(true);
      setRating(0);
      setComment('');
      setPrice('');
      setStore('');

      redirectTimeoutRef.current = setTimeout(() => {
        if (onReviewSubmitted) {
          onReviewSubmitted(currentProduct);
        } else {
          onTabChange('home');
        }
      }, 1200);
    } catch (error) {
      console.error('Fehler beim Speichern:', error);
      setSubmitError(getUserFacingErrorMessage(
        error,
        'Deine Bewertung konnte nicht gespeichert werden. Bitte versuche es erneut.',
        'Bitte melde dich an, um eine Bewertung zu posten.'
      ));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePriceChange = (event) => {
    const nextValue = normalizePriceInput(event.target.value);

    if (nextValue === '') {
      setPrice('');
      setPriceError('');
      return;
    }

    if (nextValue.startsWith('-')) {
      setPrice(nextValue);
      setPriceError(PRICE_VALIDATION_MESSAGE);
      return;
    }

    if (!isPriceInputFormatAllowed(nextValue)) {
      setPriceError(PRICE_DECIMAL_MESSAGE);
      return;
    }

    setPrice(nextValue);

    const parsedValue = parsePriceValue(nextValue);

    if (parsedValue !== null && parsedValue >= MAX_REALISTIC_PRICE_EUR) {
      setPriceError(PRICE_VALIDATION_MESSAGE);
      return;
    }

    setPriceError('');
  };

  return (
    <div className="pb-24">
      {/* Header */}
      <div className="bg-gradient-to-b from-brand-soft to-white px-4 pt-safe-6 pb-6 border-b">
        <button
          type="button"
          onClick={() => openScanner(onTabChange, requireAuth)}
          className="flex items-center gap-2 text-brand-deep font-bold mb-4 hover:text-slate-900"
        >
          <ArrowLeft size={20} />
          Zurück
        </button>

        <div className="flex items-start gap-4">
          <ProductArtwork
            src={currentProduct.image}
            alt={currentProduct.name}
            name={currentProduct.name}
            brand={currentProduct.brand}
            category={currentProduct.category}
            variant="card"
            className="h-20 w-20 flex-shrink-0 rounded-lg bg-[#F5F2EF] shadow-md"
            imageClassName="h-full w-full rounded-lg object-cover"
          />
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-slate-900">{currentProduct.name}</h1>
            <p className="text-slate-600">{currentProduct.brand}</p>
            {currentProduct.nutriScore && (
              <p className="text-sm text-slate-500">
                🥗 NutriScore: <span className="font-bold uppercase">{currentProduct.nutriScore}</span>
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => requireAuth(() => setIsDupeModalOpen(true))}
          className="mt-5 inline-flex items-center gap-2 rounded-squircle border border-brand-muted bg-brand-soft px-4 py-2.5 text-sm font-semibold text-brand-deep transition-all hover:border-brand/50 hover:bg-brand-muted/60"
        >
          <Binoculars size={16} strokeWidth={1.8} />
          Dupe vorschlagen
        </button>
      </div>

      {/* Form */}
      <form onSubmit={(e) => e.preventDefault()} className="px-4 py-6 space-y-6">
        {/* Success Message */}
        {success && (
          <div className="bg-accent-soft border border-accent-muted rounded-xl p-4" role="status">
            <p className="text-accent-strong font-bold">✅ Bewertung gespeichert!</p>
            <p className="text-sm text-accent-strong mt-1">Weiterleitung zur Startseite …</p>
          </div>
        )}

        {/* Star Rating */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-200">
          <h2 id="rating-stars-label" className="font-bold text-slate-900 mb-4">Wie ist die Qualität?</h2>
          <div className="flex gap-3 justify-center" role="group" aria-labelledby="rating-stars-label">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                aria-label={STAR_LABELS[star - 1]}
                aria-pressed={rating === star}
                onClick={() => setRating(star)}
                onMouseEnter={() => setHoveredRating(star)}
                onMouseLeave={() => setHoveredRating(0)}
                className="transition-transform hover:scale-110"
              >
                <Star
                  aria-hidden="true"
                  size={40}
                  className={`${
                    star <= (hoveredRating || rating)
                      ? 'fill-brand text-brand-strong'
                      : 'text-slate-300'
                  } transition-colors`}
                />
              </button>
            ))}
          </div>
          {rating > 0 && (
            <p className="text-center mt-3 text-slate-600">
              <span className="font-bold text-lg">{rating}</span> von 5 Sternen
            </p>
          )}
        </div>

        {/* Price */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-200">
          <label htmlFor="rating-price" className="block font-bold text-slate-900 mb-3">Preis (optional)</label>
          <div className="flex gap-2">
            <span className="text-2xl font-bold text-slate-900 self-center">€</span>
            <input
              id="rating-price"
              type="number"
              step="0.01"
              min="0.01"
              max={MAX_REALISTIC_PRICE_INPUT}
              inputMode="decimal"
              value={price}
              onChange={handlePriceChange}
              placeholder="z.B. 2,99"
              className="flex-1 px-4 py-3 border-2 border-slate-300 rounded-lg focus:outline-none focus:border-accent-mid focus:ring-2 focus:ring-accent-muted"
            />
          </div>
          {priceError && (
            <p className="mt-2 text-xs font-medium text-red-500">{priceError}</p>
          )}
        </div>

        {/* Store */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-200">
          <label htmlFor="rating-store" className="block font-bold text-slate-900 mb-3">Supermarkt (optional)</label>
          <select
            id="rating-store"
            value={store}
            onChange={(e) => setStore(e.target.value)}
            className="w-full px-4 py-3 border-2 border-slate-300 rounded-lg focus:outline-none focus:border-accent-mid focus:ring-2 focus:ring-accent-muted"
          >
            <option value="">Bitte wählen</option>
            {stores.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {/* Comment */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-200">
          <label htmlFor="rating-comment" className="block font-bold text-slate-900 mb-3">Kommentar (optional)</label>
          <textarea
            id="rating-comment"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="z. B. Super lecker, aber zu teuer"
            maxLength="500"
            rows="4"
            className="w-full px-4 py-3 border-2 border-slate-300 rounded-lg focus:outline-none focus:border-accent-mid focus:ring-2 focus:ring-accent-muted"
          />
          <p className="text-xs text-slate-500 mt-2">{comment.length}/500</p>
        </div>

        {/* Submit error */}
        {submitError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600" role="alert">
            {submitError}
          </div>
        )}

        {/* Submit Button */}
        <button
          type="button"
          disabled={isSubmitting || success || rating === 0}
          onClick={() => requireAuth(() => handleSubmit())}
          className="w-full px-6 py-4 btn-brand rounded-xl font-bold disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          <Send size={20} />
          {isSubmitting ? 'Speichere …' : 'Bewertung posten'}
        </button>
      </form>

      {isDupeModalOpen && (
        <DupeSuggestModal
          isOpen={isDupeModalOpen}
          currentProduct={dupeProductForModal}
          searchProducts={searchProducts}
          onClose={() => setIsDupeModalOpen(false)}
          onGoHome={() => {
            setIsDupeModalOpen(false);
            onTabChange('home');
          }}
        />
      )}
    </div>
  );
};
