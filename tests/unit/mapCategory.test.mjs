// Category mapping of Open Food Facts tags (mapCategory).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PRODUCT_CATEGORY, mapCategory } from '../../src/services/payloads.js';

// Real tag lists, copied verbatim, fetched on 2026-12-23.
// Source A: https://world.openfoodfacts.org/api/v2/product/<barcode>?fields=product_name,categories_tags
// Source B: https://search.openfoodfacts.org/search (field `categories` of the hit)
const REAL_PRODUCTS = [
  {
    barcode: '5449000000996',
    name: 'Coca-Cola Original',
    source: 'A',
    tags: [
      'en:beverages-and-beverages-preparations', 'en:beverages', 'en:non-alcoholic-beverages', 'en:soft-drinks',
      'en:carbonated-drinks', 'en:flavoured-soft-drinks', 'en:sodas', 'en:colas', 'en:caffeinated-colas',
      'pt:bebidas cafeína',
    ],
    expected: 'Getränke',
  },
  {
    barcode: '3274080005003',
    name: 'isabelle (spring water)',
    source: 'A',
    tags: ['en:beverages-and-beverages-preparations', 'en:beverages', 'en:waters', 'en:spring-waters', 'en:unsweetened-beverages'],
    expected: 'Getränke',
  },
  {
    barcode: '8076800195057',
    name: 'Spaghetti Nº5 (Barilla)',
    source: 'A',
    tags: [
      'en:plant-based-foods-and-beverages', 'en:plant-based-foods', 'en:cereals-and-potatoes',
      'en:cereals-and-their-products', 'en:pastas-and-dumplings', 'en:pastas', 'en:cereal-pastas',
      'en:durum-wheat-pasta', 'en:dry-pastas', 'en:spaghetti', 'en:durum-wheat-spaghetti', 'en:dry-durum-wheat-pasta',
    ],
    expected: 'Vorrat',
  },
  {
    barcode: '3017620422003',
    name: 'Nutella',
    source: 'A',
    tags: [
      'en:breakfasts', 'en:desserts', 'en:spreads', 'en:sweet-spreads', 'fr:pates-a-tartiner', 'en:chocolate-spreads',
      'en:hazelnut-spreads', 'en:cocoa-and-hazelnuts-spreads', 'en:confectionary-based-spreads',
    ],
    expected: 'Snacks',
  },
  {
    barcode: '5053990156009',
    name: 'Pringles Original',
    source: 'B',
    tags: [
      'en:plant-based-foods-and-beverages', 'en:plant-based-foods', 'en:fruits-and-vegetables-based-foods', 'en:snacks',
      'en:vegetable-based-foods-and-beverages', 'en:cereals-and-potatoes', 'en:salty-snacks', 'en:vegetables-based-foods',
      'en:appetizers', 'en:chips-and-fries', 'en:potatoes-and-their-products', 'en:vegetables', 'en:crisps',
      'en:salty-snacks-made-from-potato', 'en:crisps-made-from-reconstituted-potato',
    ],
    expected: 'Snacks',
  },
  {
    barcode: '3033490004521',
    name: 'Danone le nature 125 g x 4',
    source: 'B',
    tags: [
      'en:dairies', 'en:fermented-foods', 'en:desserts', 'en:fermented-milk-products', 'en:dairy-desserts',
      'en:fermented-dairy-desserts', 'en:yogurts', 'en:plain-fermented-dairy-desserts', 'en:cow-milk-yogurts',
      'en:plain-yogurts', 'en:plain-cow-milk-yogurts',
    ],
    expected: 'Kühlware',
  },
  {
    barcode: '0007789045349',
    name: 'Oktoberfest bratwurst',
    source: 'B',
    tags: ['en:meats-and-their-products', 'en:meats', 'en:prepared-meats', 'en:sausages'],
    expected: 'Kühlware',
  },
  {
    // Drinkable yogurt: tagged as beverage and dairy; drinks are checked first.
    barcode: '3033491485756',
    name: 'Yaourt à boire fraise framboise',
    source: 'B',
    tags: [
      'en:beverages-and-beverages-preparations', 'en:beverages', 'en:dairies', 'en:fermented-foods',
      'en:fermented-milk-products', 'en:desserts', 'en:dairy-desserts', 'en:dairy-drinks', 'en:fermented-dairy-desserts',
      'en:fermented-drinks', 'en:artificially-sweetened-beverages', 'en:fermented-milk-drinks', 'en:yogurts',
      'en:dietary-supplements', 'en:bodybuilding-supplements',
    ],
    expected: 'Getränke',
  },
];

describe('mapCategory with real Open Food Facts tags', () => {
  REAL_PRODUCTS.forEach(({ barcode, name, tags, expected }) => {
    it(`${name} (${barcode}) is ${expected}`, () => {
      assert.equal(mapCategory(tags), expected);
    });
  });
});

describe('mapCategory edge cases', () => {
  it('mixed food-and-drink umbrella tags trigger no category', () => {
    assert.equal(mapCategory(['en:plant-based-foods-and-beverages']), DEFAULT_PRODUCT_CATEGORY);
    assert.equal(mapCategory(['en:plant-based-foods']), DEFAULT_PRODUCT_CATEGORY);
    assert.equal(mapCategory(['en:plant-based-foods-and-beverages', 'en:plant-based-foods']), DEFAULT_PRODUCT_CATEGORY);
  });

  it('en:steaks is not a drink ("tea" is no substring match)', () => {
    assert.notEqual(mapCategory(['en:steaks']), 'Getränke');
    assert.equal(mapCategory(['en:meats', 'en:steaks']), 'Kühlware');
  });

  it('sweet potatoes are not sweets', () => {
    assert.equal(mapCategory(['en:sweet-potatoes']), DEFAULT_PRODUCT_CATEGORY);
  });

  it('an empty or missing list gives the default', () => {
    assert.equal(mapCategory([]), DEFAULT_PRODUCT_CATEGORY);
    assert.equal(mapCategory(), DEFAULT_PRODUCT_CATEGORY);
    assert.equal(mapCategory(null), DEFAULT_PRODUCT_CATEGORY);
  });

  it('ignores case and the language prefix', () => {
    assert.equal(mapCategory(['EN:Soft-Drinks']), 'Getränke');
    assert.equal(mapCategory(['de:Käse']), 'Kühlware');
    assert.equal(mapCategory(['fr:Boissons']), 'Getränke');
    assert.equal(mapCategory(['snacks']), 'Snacks');
  });

  it('skips non-string entries', () => {
    assert.equal(mapCategory([null, 42, 'en:crisps']), 'Snacks');
  });
});
