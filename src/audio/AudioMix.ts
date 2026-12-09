/** Channel trims, applied before the player's music/effects volume sliders.
 * Leave headroom for full-scale music files and simultaneous game effects.
 * Synth music already has its own quieter instrument envelopes.
 */
export const AUDIO_MIX = Object.freeze({
  menuMusic: 0.4,
  levelMusic: 0.5,
  minigameMusic: 0.22,
  gameEffects: 0.55,
  minigameEffects: 0.9,
  result: 0.22,
  clickPeak: 0.16,
});
