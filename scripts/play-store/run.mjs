// Creates the Play Store graphics in docs/play-store/grafiken/ from the real
// app with the fictional demo data (`npm run store:graphics`). Runs inside the
// emulators, started by scripts/demo-video/start.mjs.
//
//   icon-512.png             app icon, coral to the edge (Play rounds it)
//   feature-1024x500.png     feature graphic
//   screenshot-*.png         phone screenshots, 1080 x 1920
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { build, preview } from 'vite';
import { DEMO_ACCOUNT, productByKey } from '../demo-video/demo-data.mjs';
import {
  MOBILE_USER_AGENT,
  PREVIEW_HOST,
  PREVIEW_PORT,
  assertPortFree,
  installEmojiFont,
  isLocalUrl,
} from '../demo-video/record.mjs';
import { EMULATOR_BUILD_ENV, seedDemoData } from '../demo-video/seed.mjs';

const rootDir = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
const outDir = path.join(rootDir, 'docs', 'play-store', 'grafiken');
const distDir = path.join(rootDir, 'dist-demo');
const VIEWPORT = { width: 405, height: 720 };
const SCALE = 1080 / VIEWPORT.width;

const dataUrl = (file, type) => `data:${type};base64,${readFileSync(path.join(rootDir, file)).toString('base64')}`;
const fontFace = (weight) => `@font-face{font-family:Poppins;font-weight:${weight};src:url(${dataUrl(`node_modules/@fontsource/poppins/files/poppins-latin-${weight}-normal.woff2`, 'font/woff2')})}`;

// Android draws the app's system font stack with Roboto. The faces below sit
// under the first family of that stack, next to the emoji face of the recorder.
const PHONE_FONT_URL = '/__store-font/roboto.woff2';
const installPhoneFont = async (context) => {
  await context.route((url) => isLocalUrl(url) && url.pathname === PHONE_FONT_URL, (route) => route.fulfill({
    path: path.join(rootDir, 'node_modules/@fontsource-variable/roboto/files/roboto-latin-wght-normal.woff2'),
    contentType: 'font/woff2',
  }));
  await context.addInitScript((url) => {
    const face = new FontFace('ui-sans-serif', `url(${url}) format('woff2')`, {
      weight: '100 900',
      unicodeRange: 'U+0000-00FF,U+2000-206F,U+20AC,U+2122',
    });
    document.fonts.add(face);
    // Rejects on about:blank, where the init script runs too.
    face.load().catch(() => {});
  }, PHONE_FONT_URL);
};

const renderHtml = async (browser, { width, height, html, file }) => {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(outDir, file) });
  await page.close();
};

// Same picture as the launcher icon: the visible 72 of the 108 dp layers.
const iconLayers = (size) => {
  const layer = size * 1.5;
  const style = `position:absolute;left:${-size / 4}px;top:${-size / 4}px;width:${layer}px;height:${layer}px`;
  return `<img style="${style}" src="${dataUrl('assets/icon-background.png', 'image/png')}"><img style="${style}" src="${dataUrl('assets/icon-foreground.png', 'image/png')}">`;
};

const takeScreenshots = async (browser, baseUrl) => {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    screen: VIEWPORT,
    deviceScaleFactor: SCALE,
    isMobile: true,
    hasTouch: true,
    userAgent: MOBILE_USER_AGENT,
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
    colorScheme: 'light',
    serviceWorkers: 'block',
  });
  await context.route((url) => !isLocalUrl(url), (route) => route.abort('blockedbyclient'));
  await installEmojiFont(context);
  await installPhoneFont(context);

  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));

  const shoot = async (name) => {
    await page.waitForFunction(() => document.querySelectorAll('div.animate-pulse').length === 0);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1200); // entry animations
    await page.screenshot({ path: path.join(outDir, `screenshot-${name}.png`) });
    console.log(`  screenshot-${name}.png`);
  };
  const nav = (label) => page.locator('nav').getByRole('button', { name: label, exact: true });
  const scrollToHeading = (name) => page.getByRole('heading', { name }).evaluate((element) => {
    window.scrollTo(0, element.getBoundingClientRect().top + window.scrollY - 24);
  });

  await page.goto(baseUrl, { waitUntil: 'load' });
  await page.getByRole('button', { name: 'Login', exact: true }).tap();
  const dialog = page.getByRole('dialog', { name: 'Willkommen bei RealGood' });
  await page.locator('#auth-email').fill(DEMO_ACCOUNT.email);
  await page.locator('#auth-password').fill(DEMO_ACCOUNT.password);
  await dialog.getByRole('button', { name: 'Einloggen', exact: true }).tap();
  await dialog.waitFor({ state: 'detached' });
  await page.getByRole('heading', { name: new RegExp(`Moin, ${DEMO_ACCOUNT.displayName}!`) }).waitFor();
  await page.getByText('BESTER DUPE').first().waitFor();
  await page.evaluate(() => window.scrollTo(0, 0));
  await shoot('1-start');

  await scrollToHeading('Dupe Alarm');
  await shoot('2-dupes');

  const product = productByKey('cookie');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByPlaceholder('Produkt suchen …').fill('Hafer');
  await page.locator('.top-full button').filter({ hasText: product.name }).tap();
  await page.locator('article').first().waitFor();
  await page.locator('article').first().evaluate((element) => element.scrollIntoView({ block: 'center' }));
  await shoot('3-bewertungen');
  await page.getByRole('button', { name: 'Produktdetails schließen' }).tap();

  await nav('Feed').tap();
  await page.getByText('hat').first().waitFor();
  await shoot('4-feed');

  await nav('Hype').tap();
  await page.getByRole('heading', { name: 'Hype Check' }).waitFor();
  await page.locator('.bg-white.rounded-squircle h3').first().waitFor();
  await shoot('5-hype');

  await context.close();
  if (errors.length > 0) throw new Error(`Uncaught errors in the app:\n  ${errors.join('\n  ')}`);
};

const main = async () => {
  mkdirSync(outDir, { recursive: true });
  Object.assign(process.env, EMULATOR_BUILD_ENV);
  await build({ root: rootDir, mode: 'production', logLevel: 'warn', build: { outDir: distDir, emptyOutDir: true } });
  await seedDemoData({ now: Date.now() });
  await assertPortFree(PREVIEW_PORT, PREVIEW_HOST);

  const server = await preview({
    root: rootDir,
    logLevel: 'warn',
    build: { outDir: distDir },
    preview: { host: PREVIEW_HOST, port: PREVIEW_PORT, strictPort: true, open: false },
  });
  const browser = await chromium.launch({ headless: true });

  try {
    await takeScreenshots(browser, `http://${PREVIEW_HOST}:${PREVIEW_PORT}/`);
    await renderHtml(browser, {
      width: 512,
      height: 512,
      file: 'icon-512.png',
      html: `<body style="margin:0;overflow:hidden">${iconLayers(512)}</body>`,
    });

    const shot = (name) => dataUrl(`docs/play-store/grafiken/screenshot-${name}.png`, 'image/png');
    const phone = (name, style) => `<img src="${shot(name)}" style="position:absolute;width:236px;border-radius:26px;border:7px solid #1e1b1a;box-shadow:0 18px 40px rgba(80,15,8,.35);${style}">`;
    await renderHtml(browser, {
      width: 1024,
      height: 500,
      file: 'feature-1024x500.png',
      html: `<style>${fontFace(600)}${fontFace(800)}body{margin:0;width:1024px;height:500px;overflow:hidden;position:relative;background:#E4533F;color:#fff;font-family:Poppins}</style>
        <div style="position:absolute;left:64px;top:0;height:500px;width:460px;display:flex;flex-direction:column;justify-content:center">
          <div style="font-size:76px;font-weight:800;line-height:1;letter-spacing:-2px">RealGood</div>
          <div style="font-size:30px;font-weight:600;line-height:1.35;margin-top:24px">Scannen, bewerten,<br>günstiger finden.</div>
        </div>
        ${phone('2-dupes', 'right:64px;top:84px')}${phone('1-start', 'right:276px;top:44px')}`,
    });
  } finally {
    await browser.close();
    await server.close();
  }
};

main().then(
  () => process.exit(0),
  (error) => {
    console.error(`\nStore graphics failed: ${error.message}`);
    process.exit(1);
  },
);
