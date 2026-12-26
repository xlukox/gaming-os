/**
 * The strip of covers for the "pick a game for me" roll: which game sits in which slot and
 * how far along the strip has moved at a given moment.
 */

/** How long one roll takes, start to stop, in milliseconds. */
export const SPIN_MS = 6500;
/** Slots on the strip. The winner sits near the end so the strip has a long way to run. */
export const REEL_LENGTH = 64;
/** Slot of the winning game. A few slots follow it so the strip never ends visibly. */
export const WINNER_SLOT = 56;

export type Random = () => number;

/** Uniform whole number in [0, count) from the system's secure random source, with no modulo bias. */
export function secureInt(count: number): number {
  const range = 0x100000000;
  const limit = range - (range % count); // numbers at or above this would favour small indexes
  const buffer = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buffer);
    if (buffer[0] < limit) return buffer[0] % count;
  }
}

/**
 * Index of the winning game: every game has exactly the same chance.
 * Without a custom `random` (tests only) it uses the secure source and rejection sampling.
 */
export function pickWinner(count: number, random?: Random): number {
  if (count <= 0) throw new Error('No games to pick from');
  if (!random) return secureInt(count);
  return Math.min(count - 1, Math.floor(random() * count));
}

/**
 * Covers that can be on screen at once, roughly. Within any run of this many slots
 * (or as many as the library has games, if fewer) no game appears twice.
 */
export const VISIBLE_SLOTS = 8;

/**
 * Fills every slot with a game, repeated as often as the strip needs. Each slot is a random
 * game that is not among the nearest neighbours, so whatever stretch of the strip the user
 * sees, it shows many different games rather than the same few in a new order.
 * The winner is placed in WINNER_SLOT.
 */
export function buildReel<T>(games: readonly T[], winner: T, random: Random = Math.random): T[] {
  if (games.length === 0) return [];
  const gap = Math.min(games.length - 1, VISIBLE_SLOTS - 1);
  // Grow outwards from the winner: first to the right, then to the left, where the
  // left side also keeps its distance from the covers already placed on the right.
  const after = run(games, REEL_LENGTH - WINNER_SLOT - 1, [winner], gap, random);
  const seed = [...after.slice(0, Math.max(0, gap - 1)).reverse(), winner];
  const before = run(games, WINNER_SLOT, seed, gap, random).reverse();
  return [...before, winner, ...after];
}

/** `count` games, each different from the last `gap` games placed (`history` counts as placed). */
function run<T>(games: readonly T[], count: number, history: readonly T[], gap: number, random: Random): T[] {
  const placed = [...history];
  for (let n = 0; n < count; n++) {
    const recent = new Set(placed.slice(Math.max(0, placed.length - gap)));
    const options = games.filter((g) => !recent.has(g));
    const pool = options.length ? options : games;
    placed.push(pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))]);
  }
  return placed.slice(history.length);
}

/**
 * How far the strip has travelled (0 to 1) at time t (0 to 1): fast at first, then a long,
 * slow crawl into place, like a prize wheel losing speed.
 */
export function spinProgress(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return 1 - Math.pow(1 - x, 4);
}

/**
 * True when `winner` is the game the player has spent the most time in. Needs some playtime
 * at all, and a game tied with another for first place counts too.
 */
export function isMostPlayed(
  winner: { playtimeMinutes: number | null },
  games: readonly { playtimeMinutes: number | null }[],
): boolean {
  const minutes = winner.playtimeMinutes ?? 0;
  if (minutes <= 0) return false;
  return games.every((g) => (g.playtimeMinutes ?? 0) <= minutes);
}

/** Slot under the centre marker for a strip shifted by `offset` pixels with slots `pitch` apart. */
export function slotAt(offset: number, pitch: number): number {
  return Math.floor(offset / pitch + 0.5);
}
