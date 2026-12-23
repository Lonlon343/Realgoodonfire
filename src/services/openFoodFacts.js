// FILE: src/services/openFoodFacts.js
// Product lookup at Open Food Facts. Pure: `fetch` and the timers can be passed
// in, so the tests run without a browser. Every failure carries `error.code`:
//   'not-found' - OFF does not know the barcode (HTTP 404 or status !== 1)
//   'network'   - no connection or another non-OK answer
//   'timeout'   - no complete answer within `timeoutMs`
export const OPEN_FOOD_FACTS_FIELDS = 'code,product_name,brands,image_front_url,nutriscore_grade,categories_tags';
export const OPEN_FOOD_FACTS_TIMEOUT_MS = 10000;

export const LOOKUP_ERROR_NOT_FOUND = 'not-found';
export const LOOKUP_ERROR_NETWORK = 'network';
export const LOOKUP_ERROR_TIMEOUT = 'timeout';

export class ProductLookupError extends Error {
  constructor(code, message, { status = null, cause } = {}) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'ProductLookupError';
    this.code = code;
    this.status = status;
  }
}

// Waits at most `timeoutMs` for `promise`. Rejects with a 'timeout'
// ProductLookupError when the time is up; the timer is always cleared. The
// promise itself is not cancelled and may still settle later.
export async function withTimeout(promise, timeoutMs, {
  setTimer = globalThis.setTimeout,
  clearTimer = globalThis.clearTimeout,
} = {}) {
  let timerId = null;
  const timeout = new Promise((_, reject) => {
    timerId = setTimer(() => {
      reject(new ProductLookupError(LOOKUP_ERROR_TIMEOUT, `Keine Antwort nach ${timeoutMs} ms`));
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimer(timerId);
  }
}

export const buildOpenFoodFactsUrl = (barcode) => (
  `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}?fields=${OPEN_FOOD_FACTS_FIELDS}`
);

// Returns `data.product` of the OFF answer or throws a ProductLookupError.
// AbortController + setTimeout instead of AbortSignal.timeout: older Android
// WebViews do not have the latter. The timeout also covers reading the body,
// and the race ends the wait even if a fetch ignores the abort signal.
export async function fetchOpenFoodFactsProduct(barcode, {
  fetchImpl = globalThis.fetch,
  timeoutMs = OPEN_FOOD_FACTS_TIMEOUT_MS,
  setTimer = globalThis.setTimeout,
  clearTimer = globalThis.clearTimeout,
} = {}) {
  const controller = new AbortController();
  let timerId = null;

  const timeout = new Promise((_, reject) => {
    timerId = setTimer(() => {
      controller.abort();
      reject(new ProductLookupError(LOOKUP_ERROR_TIMEOUT, `Zeitüberschreitung beim Abruf von ${barcode}`));
    }, timeoutMs);
  });

  const lookup = (async () => {
    let response;

    try {
      response = await fetchImpl(buildOpenFoodFactsUrl(barcode), { signal: controller.signal });
    } catch (error) {
      if (controller.signal.aborted) {
        throw new ProductLookupError(LOOKUP_ERROR_TIMEOUT, `Zeitüberschreitung beim Abruf von ${barcode}`, { cause: error });
      }
      throw new ProductLookupError(LOOKUP_ERROR_NETWORK, 'Open Food Facts nicht erreichbar', { cause: error });
    }

    // OFF sends `access-control-allow-origin: *` on its 404 too (probe
    // 2026-12-23 with Origin https://localhost, the Capacitor WebView origin),
    // so in the browser and the app the 404 reaches this line as a response
    // and is not turned into a CORS TypeError.
    if (response.status === 404) {
      throw new ProductLookupError(LOOKUP_ERROR_NOT_FOUND, `Produkt mit Barcode ${barcode} nicht gefunden`, { status: 404 });
    }

    if (!response.ok) {
      throw new ProductLookupError(LOOKUP_ERROR_NETWORK, `Open Food Facts antwortete mit HTTP ${response.status}`, {
        status: response.status,
      });
    }

    let data;

    try {
      data = await response.json();
    } catch (error) {
      if (controller.signal.aborted) {
        throw new ProductLookupError(LOOKUP_ERROR_TIMEOUT, `Zeitüberschreitung beim Abruf von ${barcode}`, { cause: error });
      }
      throw new ProductLookupError(LOOKUP_ERROR_NETWORK, 'Antwort von Open Food Facts nicht lesbar', {
        status: response.status,
        cause: error,
      });
    }

    if (data?.status !== 1 || !data.product) {
      throw new ProductLookupError(LOOKUP_ERROR_NOT_FOUND, `Produkt mit Barcode ${barcode} nicht gefunden`, {
        status: response.status,
      });
    }

    return data.product;
  })();

  try {
    return await Promise.race([lookup, timeout]);
  } finally {
    clearTimer(timerId);
  }
}
