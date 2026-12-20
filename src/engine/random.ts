/**
 * Numbers from 0 up to 1 that depend only on the game's seed and the move
 * number, so that a resumed game behaves the same (BOT-07).
 */
export function seededRandom(seed: number, ply: number): () => number {
  // Mulberry32, a small generator with a 32-bit state.
  let state = (seed ^ Math.imul(ply + 1, 0x9e3779b1)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}
