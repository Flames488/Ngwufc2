import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const [html, manifest] = await Promise.all([
  readFile(new URL('index.html', root), 'utf8'),
  readFile(new URL('package.json', root), 'utf8').then(JSON.parse),
]);

test('the game shell does not fetch Three.js from a runtime CDN', () => {
  assert.doesNotMatch(html, /cdn\.jsdelivr\.net|importmap/);
});

test('the match HUD exposes separated score and action navigation regions', () => {
  assert.match(html, /id="scoreboard"/);
  assert.match(html, /id="topActions"/);
  assert.match(html, /id="tacticButton"/);
  assert.match(html, /id="mobileActions"/);
});

test('the package exposes production build, preview, and browser-test scripts', () => {
  assert.equal(typeof manifest.scripts.build, 'string');
  assert.equal(typeof manifest.scripts.preview, 'string');
  assert.equal(typeof manifest.scripts['test:e2e'], 'string');
});
