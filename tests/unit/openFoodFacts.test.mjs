// Open Food Facts lookup with a fake fetch (no network, no browser).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  LOOKUP_ERROR_NETWORK,
  LOOKUP_ERROR_NOT_FOUND,
  LOOKUP_ERROR_TIMEOUT,
  OPEN_FOOD_FACTS_TIMEOUT_MS,
  ProductLookupError,
  buildOpenFoodFactsUrl,
  fetchOpenFoodFactsProduct,
  withTimeout,
} from '../../src/services/openFoodFacts.js';

const BARCODE = '8076800195057';
const PRODUCT = { product_name: 'Spaghetti Nº5', brands: 'Barilla', categories_tags: ['en:spaghetti'] };

const jsonResponse = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

// Records every timer, so a test can check that the lookup cleared its own.
const trackedTimers = () => {
  const active = new Set();
  const cleared = [];

  return {
    active,
    cleared,
    setTimer: (fn, ms) => {
      const id = setTimeout(() => {
        active.delete(id);
        fn();
      }, ms);
      active.add(id);
      return id;
    },
    clearTimer: (id) => {
      cleared.push(id);
      active.delete(id);
      clearTimeout(id);
    },
  };
};

const expectLookupError = async (promise, code) => {
  await assert.rejects(promise, (error) => {
    assert.ok(error instanceof ProductLookupError, `unexpected error ${error}`);
    assert.equal(error.code, code);
    return true;
  });
};

describe('fetchOpenFoodFactsProduct', () => {
  it('200 with a product returns data.product and calls the v2 product URL', async () => {
    let calledUrl = null;
    let calledSignal = null;
    const fetchImpl = async (url, options) => {
      calledUrl = url;
      calledSignal = options.signal;
      return jsonResponse(200, { code: BARCODE, status: 1, status_verbose: 'product found', product: PRODUCT });
    };

    const product = await fetchOpenFoodFactsProduct(BARCODE, { fetchImpl });

    assert.deepEqual(product, PRODUCT);
    assert.equal(calledUrl, buildOpenFoodFactsUrl(BARCODE));
    assert.match(calledUrl, /^https:\/\/world\.openfoodfacts\.org\/api\/v2\/product\/8076800195057\?fields=/);
    assert.ok(calledSignal && calledSignal.aborted === false);
  });

  it('404 with status 0 (real OFF answer for an unknown barcode) is not-found', async () => {
    const fetchImpl = async () => jsonResponse(404, { code: '4999999999991', status: 0, status_verbose: 'product not found' });
    await expectLookupError(fetchOpenFoodFactsProduct('4999999999991', { fetchImpl }), LOOKUP_ERROR_NOT_FOUND);
  });

  it('404 without a JSON body is not-found', async () => {
    const fetchImpl = async () => ({ ok: false, status: 404, json: async () => { throw new SyntaxError('no json'); } });
    await expectLookupError(fetchOpenFoodFactsProduct(BARCODE, { fetchImpl }), LOOKUP_ERROR_NOT_FOUND);
  });

  it('200 with status 0 is not-found', async () => {
    const fetchImpl = async () => jsonResponse(200, { code: BARCODE, status: 0, status_verbose: 'product not found' });
    await expectLookupError(fetchOpenFoodFactsProduct(BARCODE, { fetchImpl }), LOOKUP_ERROR_NOT_FOUND);
  });

  it('200 with status 1 but no product is not-found', async () => {
    const fetchImpl = async () => jsonResponse(200, { code: BARCODE, status: 1 });
    await expectLookupError(fetchOpenFoodFactsProduct(BARCODE, { fetchImpl }), LOOKUP_ERROR_NOT_FOUND);
  });

  it('500 is a network problem and keeps the HTTP status', async () => {
    const fetchImpl = async () => jsonResponse(500, { error: 'boom' });
    await assert.rejects(fetchOpenFoodFactsProduct(BARCODE, { fetchImpl }), (error) => {
      assert.equal(error.code, LOOKUP_ERROR_NETWORK);
      assert.equal(error.status, 500);
      return true;
    });
  });

  it('a rejected fetch (TypeError) is a network problem', async () => {
    const fetchImpl = async () => { throw new TypeError('Failed to fetch'); };
    await assert.rejects(fetchOpenFoodFactsProduct(BARCODE, { fetchImpl }), (error) => {
      assert.equal(error.code, LOOKUP_ERROR_NETWORK);
      assert.ok(error.cause instanceof TypeError);
      return true;
    });
  });

  it('a 200 with an unreadable body is a network problem', async () => {
    const fetchImpl = async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError('bad json'); } });
    await expectLookupError(fetchOpenFoodFactsProduct(BARCODE, { fetchImpl }), LOOKUP_ERROR_NETWORK);
  });

  it('a hanging fetch that honours the abort signal ends as timeout and is aborted', async () => {
    let signal = null;
    const fetchImpl = (url, options) => new Promise((_, reject) => {
      signal = options.signal;
      signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
    });
    const started = Date.now();

    await expectLookupError(fetchOpenFoodFactsProduct(BARCODE, { fetchImpl, timeoutMs: 30 }), LOOKUP_ERROR_TIMEOUT);

    assert.equal(signal.aborted, true);
    assert.ok(Date.now() - started < 2000);
  });

  it('a hanging fetch that ignores the abort signal still ends as timeout', async () => {
    const fetchImpl = () => new Promise(() => {});
    await expectLookupError(fetchOpenFoodFactsProduct(BARCODE, { fetchImpl, timeoutMs: 30 }), LOOKUP_ERROR_TIMEOUT);
  });

  it('a body that never finishes ends as timeout', async () => {
    const fetchImpl = async () => ({ ok: true, status: 200, json: () => new Promise(() => {}) });
    await expectLookupError(fetchOpenFoodFactsProduct(BARCODE, { fetchImpl, timeoutMs: 30 }), LOOKUP_ERROR_TIMEOUT);
  });

  it('the default time limit is 10 seconds', async () => {
    const delays = [];
    const fetchImpl = async () => jsonResponse(200, { status: 1, product: PRODUCT });
    await fetchOpenFoodFactsProduct(BARCODE, {
      fetchImpl,
      setTimer: (fn, ms) => { delays.push(ms); return setTimeout(fn, ms); },
      clearTimer: clearTimeout,
    });
    assert.equal(OPEN_FOOD_FACTS_TIMEOUT_MS, 10000);
    assert.deepEqual(delays, [10000]);
  });

  it('clears its timer on success, on not-found, on network errors and after a timeout', async () => {
    const cases = [
      async () => jsonResponse(200, { status: 1, product: PRODUCT }),
      async () => jsonResponse(404, { status: 0 }),
      async () => { throw new TypeError('Failed to fetch'); },
      () => new Promise(() => {}),
    ];

    for (const fetchImpl of cases) {
      const timers = trackedTimers();
      await fetchOpenFoodFactsProduct(BARCODE, { fetchImpl, timeoutMs: 30, ...timers }).catch(() => {});
      assert.equal(timers.cleared.length, 1);
      assert.equal(timers.active.size, 0);
    }
  });
});

describe('withTimeout (bound for the product write after a scan)', () => {
  it('returns the value of a promise that settles in time and clears its timer', async () => {
    const timers = trackedTimers();
    assert.equal(await withTimeout(Promise.resolve('ok'), 1000, timers), 'ok');
    assert.equal(timers.cleared.length, 1);
    assert.equal(timers.active.size, 0);
  });

  it('passes a rejection through unchanged', async () => {
    const failure = new Error('permission-denied');
    await assert.rejects(withTimeout(Promise.reject(failure), 1000), (error) => error === failure);
  });

  it('rejects with timeout when the promise never settles', async () => {
    const timers = trackedTimers();
    const started = Date.now();
    await expectLookupError(withTimeout(new Promise(() => {}), 30, timers), LOOKUP_ERROR_TIMEOUT);
    assert.ok(Date.now() - started < 2000);
    assert.equal(timers.active.size, 0);
  });
});
