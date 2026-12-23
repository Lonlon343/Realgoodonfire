// Brand colour guard: token contrast (WCAG AA) and no leftovers of the old
// dark coral buttons or the old green accent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const css = readFileSync(join(root, 'src/index.css'), 'utf8');

const tokens = Object.fromEntries(
  [...css.matchAll(/--color-([a-z-]+):\s*(#[0-9A-Fa-f]{6})/g)].map((m) => [m[1], m[2]]),
);

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const token = (name) => {
  assert.ok(tokens[name], `token --color-${name} missing`);
  return tokens[name];
};

const sourceFiles = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(jsx?|tsx?|css)$/.test(name) ? [path] : [];
  });

const filesMatching = (pattern, allow = []) =>
  sourceFiles(join(root, 'src'))
    .map((path) => relative(root, path))
    .filter((path) => !allow.includes(path))
    .filter((path) => pattern.test(readFileSync(join(root, path), 'utf8')));

test('spec token values', () => {
  assert.equal(token('brand'), '#FF5A45');
  assert.equal(token('brand-light'), '#FF7A66');
  assert.equal(token('ink'), '#1F1A17');
  assert.equal(token('accent'), '#14C8D4');
  assert.equal(token('accent-mid'), '#0E9FB0');
  assert.equal(token('accent-strong'), '#0E7490');
  assert.equal(token('accent-soft'), '#E6FAFB');
  assert.equal(token('accent-muted'), '#A5EDF2');
  assert.equal(token('accent-deep'), '#0B6478');
  assert.equal(token('page'), '#FDFDFD');
});

test('text contrast meets WCAG AA (4.5:1)', () => {
  const pairs = [
    ['ink', 'brand'],
    ['ink', 'brand-light'],
    ['accent-strong', '#FFFFFF'],
    ['accent-strong', 'accent-soft'],
    ['brand-strong', '#FFFFFF'],
  ];
  for (const [fg, bg] of pairs) {
    const ratio = contrast(token(fg), bg.startsWith('#') ? bg : token(bg));
    assert.ok(ratio >= 4.5, `${fg} on ${bg}: ${ratio.toFixed(2)} < 4.5`);
  }
});

test('meaningful turquoise graphics meet 3:1 on white', () => {
  const ratio = contrast(token('accent-mid'), '#FFFFFF');
  assert.ok(ratio >= 3, `accent-mid on white: ${ratio.toFixed(2)} < 3`);
});

test('green positive tokens are gone', () => {
  assert.equal(tokens.positive, undefined);
  assert.equal(tokens['positive-strong'], undefined);
});

test('no dark coral button fills or their hard-coded shadows remain', () => {
  assert.deepEqual(filesMatching(/bg-brand-strong|bg-brand-deep/), []);
  assert.deepEqual(filesMatching(/rgba\(\s*200,\s*70,\s*59/), []);
  assert.deepEqual(filesMatching(/rgba\(\s*255,\s*111,\s*97/), []);
});

test('secondary text on the coral fade meets AA', () => {
  const fadeStart = css.match(/\.bg-brand-fade\s*{[^}]*?(#[0-9A-Fa-f]{6})/)[1];
  const ratio = contrast('#475569', fadeStart); // slate-600
  assert.ok(ratio >= 4.5, `slate-600 on ${fadeStart}: ${ratio.toFixed(2)} < 4.5`);
});

test('small coral and turquoise text on the darkest point of the coral fade meets AA', () => {
  const fadeStart = css.match(/\.bg-brand-fade\s*{[^}]*?(#[0-9A-Fa-f]{6})/)[1];
  for (const name of ['brand-deep', 'accent-deep']) {
    const ratio = contrast(token(name), fadeStart);
    assert.ok(ratio >= 4.5, `${name} on ${fadeStart}: ${ratio.toFixed(2)} < 4.5`);
  }
});

test('no green accent classes outside category palettes', () => {
  assert.deepEqual(
    filesMatching(/\b(emerald-|green-|positive)/, [
      'src/components/ProductArtwork.jsx',
      'src/components/Avatar.jsx',
    ]),
    [],
  );
});
