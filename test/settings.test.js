import test from 'node:test';
import assert from 'node:assert/strict';
import { graphicsPixelRatio, normalizeGameSettings } from '../src/systems/settings.js';

test('game settings normalize unknown values without changing safe defaults', () => {
  assert.deepEqual(normalizeGameSettings(null), { quality: 'balanced', crowdAudio: true });
  assert.deepEqual(normalizeGameSettings({ quality: 'unsupported', crowdAudio: 0 }), {
    quality: 'balanced',
    crowdAudio: true,
  });
  assert.deepEqual(normalizeGameSettings({ quality: 'low', crowdAudio: false }), {
    quality: 'low',
    crowdAudio: false,
  });
  assert.equal(normalizeGameSettings({ quality: 'ultra' }).quality, 'ultra');
});

test('graphics quality respects the target device pixel-ratio budgets', () => {
  assert.equal(graphicsPixelRatio('low', 3, false), 1);
  assert.equal(graphicsPixelRatio('balanced', 3, true), 1.2);
  assert.equal(graphicsPixelRatio('balanced', 3, false), 1.5);
  assert.equal(graphicsPixelRatio('high', 3, false), 1.6);
  assert.equal(graphicsPixelRatio('ultra', 3, false), 2);
});
