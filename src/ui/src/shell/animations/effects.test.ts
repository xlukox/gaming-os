import { expect, test } from 'vitest';
import { fireSources } from './FireBurst';
import { flakePath, frostPaths } from './FreezeFrost';
import { codeGlyphs } from './GlitchBurst';
import { boltWithBranches } from './LightningStrike';

const box = { top: 300, left: 100, width: 240, height: 48 };

test('fire starts on the bottom edge and the lower half of the sides, never above the middle', () => {
  const points = fireSources(box, 4);
  expect(points.filter((p) => p.y === 1).length).toBeGreaterThan(10);
  for (const p of points) {
    expect(p.x).toBeGreaterThanOrEqual(0);
    expect(p.x).toBeLessThanOrEqual(1);
    expect(p.y).toBeGreaterThanOrEqual(0.45);
    expect(p.scale).toBeGreaterThan(0);
  }
  expect(fireSources(box, 4)).toEqual(points);
});

test('frost grows from the outline of the box and is the same for the same seed', () => {
  const paths = frostPaths(240, 48, 9);
  expect(paths.length).toBeGreaterThanOrEqual(6);
  for (const d of paths) {
    const [x, y] = d.slice(1).split(' ').map(Number);
    const onEdge = x === 0 || y === 0 || Math.abs(x - 240) < 0.1 || Math.abs(y - 48) < 0.1;
    expect(onEdge).toBe(true);
  }
  expect(frostPaths(240, 48, 9)).toEqual(paths);
});

test('snowflakes have six arms and differ from seed to seed', () => {
  const flake = flakePath(3);
  expect(flake.match(/M0 0/g)).toHaveLength(6);
  expect(flakePath(4)).not.toBe(flake);
});

test('every bolt has a main path that ends on the target, plus one to three branches', () => {
  const paths = boltWithBranches(50, -10, 120, 300, 7);
  expect(paths[0]?.endsWith('L120.0 300.0')).toBe(true);
  expect(paths.length).toBeGreaterThanOrEqual(2);
  expect(paths.length).toBeLessThanOrEqual(4);
});

test('code streams have the requested length and repeat for the same seed', () => {
  expect([...codeGlyphs(12, 5)]).toHaveLength(12);
  expect(codeGlyphs(12, 5)).toBe(codeGlyphs(12, 5));
});

test('every slot reel ends on its stop symbol and never repeats a symbol back to back', async () => {
  const { reelStrip, SYMBOLS, STRIP_LENGTH } = await import('./slotReels');
  for (const stop of SYMBOLS) {
    for (let n = 0; n < 20; n++) {
      const strip = reelStrip(stop);
      expect(strip).toHaveLength(STRIP_LENGTH);
      expect(strip.at(-1)).toBe(stop);
      strip.slice(1).forEach((symbol, i) => expect(symbol).not.toBe(strip[i]));
    }
  }
});

test('slot outcomes are mostly mixed, three of a kind is rare and happens only by the jackpot roll', async () => {
  const { spinOutcome, isJackpot, JACKPOT_CHANCE, SYMBOLS } = await import('./slotReels');
  // A roll under the chance is a jackpot, over it never is, whatever the symbols drawn.
  let calls = 0;
  const lucky = () => (calls++ === 0 ? 0 : 0.5);
  expect(isJackpot(spinOutcome(lucky))).toBe(true);
  for (let n = 0; n < 500; n++) {
    const stops = spinOutcome(() => (n % 7) / 7 + 0.01 + JACKPOT_CHANCE);
    expect(isJackpot(stops)).toBe(false);
  }
  // Real randomness: everything valid, jackpots rare, and more than one kind of symbol shows up.
  const seen = new Set<string>();
  let jackpots = 0;
  for (let n = 0; n < 4000; n++) {
    const stops = spinOutcome();
    expect(stops).toHaveLength(3);
    stops.forEach((s) => {
      expect(SYMBOLS).toContain(s);
      seen.add(s);
    });
    if (isJackpot(stops)) jackpots++;
  }
  expect(seen.size).toBe(SYMBOLS.length);
  expect(jackpots).toBeGreaterThan(0);
  expect(jackpots).toBeLessThan(4000 * 0.12);
});

test('a card gets a reel window of half its height, a button gets reels filling it', async () => {
  const { isCard, windowSize } = await import('./slotWindow');
  const button = { top: 0, left: 0, width: 160, height: 44 };
  const card = { top: 0, left: 0, width: 220, height: 300 };
  expect(isCard(button)).toBe(false);
  expect(windowSize(button)).toEqual({ width: 160, height: 44 });
  expect(isCard(card)).toBe(true);
  expect(windowSize(card).height).toBe(150);
  expect(windowSize(card).width).toBeLessThan(card.width);
});
