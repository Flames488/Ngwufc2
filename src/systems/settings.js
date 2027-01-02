export const graphicsQualities = ['low', 'balanced', 'high', 'ultra'];

export function normalizeGameSettings(settings) {
  const input = settings && typeof settings === 'object' ? settings : {};
  return {
    quality: graphicsQualities.includes(input.quality) ? input.quality : 'balanced',
    crowdAudio: input.crowdAudio !== false,
  };
}

export function graphicsPixelRatio(quality, devicePixelRatio, isCoarsePointer) {
  const limit = quality === 'ultra' ? 2 : quality === 'high' ? 1.6 : quality === 'low' ? 1 : isCoarsePointer ? 1.2 : 1.5;
  return Math.min(devicePixelRatio || 1, limit);
}
