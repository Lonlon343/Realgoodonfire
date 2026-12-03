import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getLegalPage, LEGAL_PAGES, LEGAL_PATHS, LEGAL_PAGE_TITLES } from '../../src/utils/legalRoutes.js';

describe('getLegalPage', () => {
  it('maps the public privacy path', () => {
    assert.equal(getLegalPage('/datenschutz'), LEGAL_PAGES.privacy);
  });

  it('maps the public account deletion path', () => {
    assert.equal(getLegalPage('/konto-loeschen'), LEGAL_PAGES.accountDeletion);
  });

  it('tolerates trailing slashes and upper case', () => {
    assert.equal(getLegalPage('/datenschutz/'), LEGAL_PAGES.privacy);
    assert.equal(getLegalPage('/konto-loeschen//'), LEGAL_PAGES.accountDeletion);
    assert.equal(getLegalPage('/Datenschutz'), LEGAL_PAGES.privacy);
  });

  it('returns null for the app and unknown paths', () => {
    assert.equal(getLegalPage('/'), null);
    assert.equal(getLegalPage(''), null);
    assert.equal(getLegalPage('/index.html'), null);
    assert.equal(getLegalPage('/datenschutz/extra'), null);
    assert.equal(getLegalPage('/datenschutzerklaerung'), null);
    assert.equal(getLegalPage('/konto'), null);
  });

  it('returns null for non-string input', () => {
    assert.equal(getLegalPage(undefined), null);
    assert.equal(getLegalPage(null), null);
  });

  it('has a path and a title for every page', () => {
    for (const page of Object.values(LEGAL_PAGES)) {
      assert.equal(typeof LEGAL_PATHS[page], 'string');
      assert.equal(getLegalPage(LEGAL_PATHS[page]), page);
      assert.ok(LEGAL_PAGE_TITLES[page]);
    }
  });
});
