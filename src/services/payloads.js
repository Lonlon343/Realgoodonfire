// FILE: src/services/payloads.js
// Pure builders for the documents the client writes. They mirror the limits in
// firestore.rules, so a payload built here is accepted by the rules. No Firebase
// imports: the tests use these functions directly.
import { calculateDupeMatchScore, calculatePriceSavingsPercentage } from './dupeScore.js';

// Same patterns as firestore.rules (isValidProductId, isAllowedImage).
export const PRODUCT_ID_PATTERN = /^[0-9]{8,14}$/;
export const PRODUCT_IMAGE_PATTERN = /^https:\/\/[a-z0-9.-]+\.openfoodfacts\.(org|net)\/.*$/;

export const PRODUCT_NAME_MAX_LENGTH = 200;
export const PRODUCT_BRAND_MAX_LENGTH = 120;
export const PRODUCT_CATEGORY_MAX_LENGTH = 40;
export const DUPE_CATEGORY_MAX_LENGTH = 60;
export const NUTRI_SCORE_MAX_LENGTH = 20;
export const DEFAULT_PRODUCT_NAME = 'Unbekanntes Produkt';
export const DEFAULT_PRODUCT_BRAND = 'Marke unbekannt';
export const DEFAULT_PRODUCT_CATEGORY = 'Vorrat';
export const INVALID_BARCODE_MESSAGE = 'Bitte gib einen gültigen Barcode mit 8 bis 14 Ziffern ein.';

// Truncates by Unicode code points, so a surrogate pair is never split.
export const truncateText = (value, maxLength) => {
  if (typeof value !== 'string') {
    return '';
  }

  const characters = Array.from(value);
  return characters.length > maxLength ? characters.slice(0, maxLength).join('') : value;
};

export const normalizeBarcode = (value) => {
  const barcode = String(value ?? '').trim();

  if (!PRODUCT_ID_PATTERN.test(barcode)) {
    throw new Error(INVALID_BARCODE_MESSAGE);
  }

  return barcode;
};

// Keeps only images the rules accept (https on an OpenFoodFacts host), else ''.
export const normalizeProductImage = (value) => {
  if (typeof value !== 'string') {
    return '';
  }

  const trimmedValue = value.trim();

  if (!trimmedValue || trimmedValue.length > 2048 || !PRODUCT_IMAGE_PATTERN.test(trimmedValue)) {
    return '';
  }

  return trimmedValue;
};

// ── Map OpenFoodFacts tags to one of the app categories ──
// A tag ("en:soft-drinks") is split into words ("soft", "drinks") and compared
// with whole keywords, never as a substring: "tea" must not hit "steaks".
// English and German tags name the product type in their last word ("water-
// biscuits" are biscuits, "erfrischungsgetränke" are drinks), so only that head
// word counts there; for other languages every word counts. German heads also
// match by word ending ("erfrischungsgetränke" ends in "getränke"). The first
// category in this order with a match wins; no match -> default.
const CATEGORY_MATCHERS = [
  {
    category: 'Getränke',
    keywords: [
      'beverage', 'beverages', 'drink', 'drinks', 'water', 'waters', 'juice', 'juices',
      'soda', 'sodas', 'coffee', 'coffees', 'tea', 'teas', 'getränke', 'boisson', 'boissons',
    ],
    germanEndings: ['getränke', 'saft', 'säfte', 'wasser'],
  },
  {
    category: 'Snacks',
    keywords: [
      'snack', 'snacks', 'chips', 'crisps', 'cracker', 'crackers', 'cookie', 'cookies',
      'sweets', 'candy', 'candies', 'chocolate', 'chocolates', 'biscuit', 'biscuits',
      'confectionery', 'confectioneries', 'süßwaren', 'confiserie', 'confiseries',
    ],
    germanEndings: ['süßwaren', 'schokolade', 'kekse', 'chips'],
  },
  {
    category: 'Kühlware',
    keywords: [
      'dairy', 'dairies', 'milk', 'milks', 'milch', 'cheese', 'cheeses', 'käse',
      'yogurt', 'yogurts', 'yoghurt', 'yoghurts', 'joghurt',
      'meat', 'meats', 'fleisch', 'wurst', 'sausages',
    ],
    germanEndings: ['milchprodukte', 'milch', 'käse', 'joghurt', 'wurst', 'wurstwaren', 'fleisch'],
  },
];

// Languages whose compound tags put the product type last.
const HEAD_FINAL_LANGUAGES = new Set(['', 'en', 'de']);
// Words that start a trailing qualifier: "salty-snacks-made-from-potato".
const QUALIFIER_WORDS = new Set(['made', 'with', 'from', 'for', 'in', 'of']);

// Language (without ":", '' if none) and lowercase words of one tag.
const parseTag = (tag) => {
  if (typeof tag !== 'string') {
    return { language: '', words: [] };
  }

  const value = tag.trim().toLowerCase();
  const prefix = value.match(/^([a-z]{2,3}):/);

  return {
    language: prefix ? prefix[1] : '',
    words: value.slice(prefix ? prefix[0].length : 0).split(/[-\s]+/).filter(Boolean),
  };
};

// Head words: the last word before a qualifier, for each part around "and"
// ("meats-and-their-products" -> "meats", "products").
const headWords = (words) => {
  const heads = [];
  let part = [];

  const closePart = () => {
    const cut = part.findIndex((word) => QUALIFIER_WORDS.has(word));
    const kept = cut === -1 ? part : part.slice(0, cut);
    if (kept.length > 0) heads.push(kept[kept.length - 1]);
    part = [];
  };

  words.forEach((word) => {
    if (word === 'and') {
      closePart();
    } else {
      part.push(word);
    }
  });
  closePart();

  return heads;
};

// Umbrella tags that mix food and drink ("plant-based-foods-and-beverages",
// "vegetable-based-foods-and-beverages") say nothing about the product type.
const isMixedUmbrellaTag = (words) => words.includes('foods') && words.includes('beverages');

const matchesCategory = ({ keywords, germanEndings }, { language, word }) => (
  keywords.includes(word)
  || (language === 'de' && germanEndings.some((ending) => word.endsWith(ending)))
);

export function mapCategory(offTags = []) {
  const candidates = [];

  (Array.isArray(offTags) ? offTags : []).forEach((tag) => {
    const { language, words } = parseTag(tag);

    if (isMixedUmbrellaTag(words)) {
      return;
    }

    const counted = HEAD_FINAL_LANGUAGES.has(language) ? headWords(words) : words;
    counted.forEach((word) => candidates.push({ language, word }));
  });

  for (const matcher of CATEGORY_MATCHERS) {
    if (candidates.some((candidate) => matchesCategory(matcher, candidate))) return matcher.category;
  }

  return DEFAULT_PRODUCT_CATEGORY;
}

const normalizeNutriScore = (value) => (
  typeof value === 'string' && value.trim()
    ? truncateText(value.trim(), NUTRI_SCORE_MAX_LENGTH)
    : null
);

// Display data of a product from an OpenFoodFacts API response (`data.product`).
export const buildProductFromOpenFoodFacts = (offProduct, barcode) => ({
  id: barcode,
  name: truncateText(offProduct?.product_name || DEFAULT_PRODUCT_NAME, PRODUCT_NAME_MAX_LENGTH),
  brand: truncateText(offProduct?.brands || DEFAULT_PRODUCT_BRAND, PRODUCT_BRAND_MAX_LENGTH),
  image: normalizeProductImage(offProduct?.image_front_url),
  nutriScore: normalizeNutriScore(offProduct?.nutriscore_grade),
  category: truncateText(mapCategory(offProduct?.categories_tags || []), PRODUCT_CATEGORY_MAX_LENGTH),
  source: 'api',
});

// Descriptive fields of a product document (shared by both create paths).
const buildProductDescriptiveFields = (product) => {
  const name = truncateText(product?.name || DEFAULT_PRODUCT_NAME, PRODUCT_NAME_MAX_LENGTH);
  const brand = truncateText(product?.brand || '', PRODUCT_BRAND_MAX_LENGTH);

  return {
    name,
    brand,
    image: normalizeProductImage(product?.image),
    nutriScore: normalizeNutriScore(product?.nutriScore),
    category: truncateText(product?.category || DEFAULT_PRODUCT_CATEGORY, PRODUCT_CATEGORY_MAX_LENGTH),
    // Lowercase fields enable efficient prefix search queries.
    nameLower: truncateText(name.toLowerCase(), PRODUCT_NAME_MAX_LENGTH),
    brandLower: truncateText(brand.toLowerCase(), PRODUCT_BRAND_MAX_LENGTH),
  };
};

// First import of a scanned product (real accounts only, see firestore.rules).
export const buildProductCreatePayload = (product, createdAt) => ({
  ...buildProductDescriptiveFields(product),
  createdAt,
  reviewCount: 0,
  averageRating: 0,
});

// Running average at full float precision. It is never rounded before storing:
// a rounded value fed back into the next step drifts and finally freezes (after
// ~100 reviews one more review no longer moves a one-decimal value). The views
// round for display only (toFixed(1)). Same formula as averageIsValid in
// firestore.rules, so the stored value matches the rules' recomputation.
export const computeNextAverageRating = (currentAverage, currentCount, rating) => (
  ((currentAverage * currentCount) + rating) / (currentCount + 1)
);

export const buildReviewPayload = (review, authUser, parsedPrice, createdAt) => ({
  productId: review.productId,
  productName: truncateText(review.productName || DEFAULT_PRODUCT_NAME, PRODUCT_NAME_MAX_LENGTH),
  brand: truncateText(review.brand || '', PRODUCT_BRAND_MAX_LENGTH),
  image: normalizeProductImage(review.image),
  rating: review.rating || 0,
  comment: review.comment || '',
  price: parsedPrice,
  store: review.store || null,
  isDupe: Boolean(review.isDupe),
  dupeTarget: review.isDupe ? review.dupeTarget || null : null,
  createdAt,
  ...(authUser && {
    userId: authUser.uid,
    userName: authUser.displayName || 'Foodie',
    userAvatar: authUser.photoURL || null,
  }),
});

const isPositivePrice = (value) => typeof value === 'number' && Number.isFinite(value) && value > 0;

// Product write of the addReview transaction. `existingData` is null when the
// product document does not exist yet; it is then created from the review data
// (category and Nutri-Score default like a scan without data).
export const buildReviewProductWrite = ({ existingData, review, reviewId, parsedPrice, createdAt }) => {
  const rating = review.rating || 0;
  const priceField = isPositivePrice(parsedPrice) ? { price: parsedPrice } : {};

  if (!existingData) {
    return {
      type: 'create',
      payload: {
        ...buildProductDescriptiveFields({
          name: review.productName,
          brand: review.brand,
          image: review.image,
          nutriScore: review.nutriScore,
          category: review.category,
        }),
        createdAt,
        reviewCount: 1,
        averageRating: rating,
        lastReviewId: reviewId,
        ...priceField,
      },
    };
  }

  const currentCount = typeof existingData.reviewCount === 'number' ? existingData.reviewCount : 0;
  const currentAverage = typeof existingData.averageRating === 'number' ? existingData.averageRating : 0;

  return {
    type: 'update',
    payload: {
      reviewCount: currentCount + 1,
      averageRating: computeNextAverageRating(currentAverage, currentCount, rating),
      lastReviewId: reviewId,
      ...priceField,
    },
  };
};

export const getDupeDocId = (originalId, dupeId) => `${originalId}_${dupeId}`;

export const buildDupePayload = ({ originalProduct, dupeProduct, originalPrice, dupePrice, uid, createdAt }) => {
  const priceSavingsPercentage = calculatePriceSavingsPercentage(originalPrice, dupePrice);
  const votes = { up: 1, down: 0 };

  return {
    originalId: originalProduct.id,
    originalName: truncateText(originalProduct.name || 'Unbekanntes Original', PRODUCT_NAME_MAX_LENGTH),
    originalBrand: truncateText(originalProduct.brand || '', PRODUCT_BRAND_MAX_LENGTH),
    originalCategory: truncateText(originalProduct.category || '', DUPE_CATEGORY_MAX_LENGTH),
    originalImage: normalizeProductImage(originalProduct.image),
    originalPrice,
    dupeId: dupeProduct.id,
    dupeName: truncateText(dupeProduct.name || DEFAULT_PRODUCT_NAME, PRODUCT_NAME_MAX_LENGTH),
    dupeBrand: truncateText(dupeProduct.brand || '', PRODUCT_BRAND_MAX_LENGTH),
    dupeCategory: truncateText(dupeProduct.category || '', DUPE_CATEGORY_MAX_LENGTH),
    dupeImage: normalizeProductImage(dupeProduct.image),
    dupePrice,
    createdBy: uid,
    matchScore: calculateDupeMatchScore(priceSavingsPercentage, votes),
    priceSavingsPercentage,
    votes,
    userVotes: { [uid]: 'up' },
    createdAt,
  };
};

// What a report can point at. Each type is stored in its own field, and a
// report carries exactly one of them (hasValidReportTarget in firestore.rules).
export const REPORT_TARGETS = {
  REVIEW: 'review',
  USER: 'user',
  DUPE: 'dupe',
};

const REPORT_TARGET_FIELDS = {
  [REPORT_TARGETS.REVIEW]: 'reviewId',
  [REPORT_TARGETS.USER]: 'reportedUserId',
  [REPORT_TARGETS.DUPE]: 'reportedDupeId',
};

export const buildReportPayload = ({ target, reporterUserId, reason, details, createdAt }) => {
  const targetField = REPORT_TARGET_FIELDS[target?.type];

  if (!targetField || !target.id) {
    throw new Error('Unbekanntes Ziel der Meldung.');
  }

  const trimmedDetails = typeof details === 'string' ? details.trim() : '';

  return {
    [targetField]: target.id,
    reporterUserId,
    reason,
    details: trimmedDetails || null,
    status: 'pending',
    createdAt,
  };
};
