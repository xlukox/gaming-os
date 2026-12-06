/** Everything a reel can show. The seven is the classic one. */
export const SYMBOLS = ['🍒', '🍋', '🍊', '🍇', '🍉', '🍀', '7'];
/** Symbols in one reel's strip, the one it stops on included. */
export const STRIP_LENGTH = 14;
/** Chance that all three reels stop on the same symbol: the jackpot. */
export const JACKPOT_CHANCE = 0.05;

type Random = () => number;

function pick(random: Random, ...except: (string | undefined)[]): string {
  const pool = SYMBOLS.filter((symbol) => !except.includes(symbol));
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))]!;
}

export function isJackpot(stops: readonly string[]): boolean {
  return stops.length > 0 && stops.every((symbol) => symbol === stops[0]);
}

/**
 * What the three reels stop on. Usually a random mix that is not a win; now and then
 * (`JACKPOT_CHANCE`) all three show the same symbol, any of them, not always the seven.
 */
export function spinOutcome(random: Random = Math.random, reels = 3): string[] {
  if (random() < JACKPOT_CHANCE) return Array<string>(reels).fill(pick(random));
  const stops = Array.from({ length: reels }, () => pick(random));
  // Three of a kind by chance would be an unannounced jackpot, so the last reel is moved off it.
  if (isJackpot(stops)) stops[reels - 1] = pick(random, stops[0]);
  return stops;
}

/** The symbols one reel spins through. Ends on `stop`, never shows the same symbol twice in a row. */
export function reelStrip(stop: string, random: Random = Math.random): string[] {
  const strip: string[] = [];
  for (let i = 0; i < STRIP_LENGTH - 1; i++) {
    // The symbol right before the stop must differ from it, or the reel would seem to stop one step early.
    strip.push(pick(random, strip[i - 1], i === STRIP_LENGTH - 2 ? stop : undefined));
  }
  strip.push(stop);
  return strip;
}
