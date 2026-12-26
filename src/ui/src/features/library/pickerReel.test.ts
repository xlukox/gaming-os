import { describe, expect, it } from 'vitest';
import { buildReel, isMostPlayed, pickWinner, REEL_LENGTH, slotAt, spinProgress, VISIBLE_SLOTS, WINNER_SLOT } from './pickerReel';

/** Repeatable "random" numbers so the tests always see the same rolls. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

describe('pickWinner', () => {
  it('gives every game the same chance', () => {
    const counts = [0, 0, 0, 0, 0];
    const random = seeded(7);
    for (let i = 0; i < 50000; i++) counts[pickWinner(5, random)]++;
    for (const count of counts) expect(Math.abs(count - 10000)).toBeLessThan(500);
  });

  it('is also even with the real secure random source', () => {
    const counts = new Array<number>(7).fill(0);
    for (let i = 0; i < 70000; i++) counts[pickWinner(7)]++;
    for (const count of counts) expect(Math.abs(count - 10000)).toBeLessThan(600);
  });

  it('stays in range even when the random number is at its top', () => {
    expect(pickWinner(3, () => 0.9999999999)).toBe(2);
    expect(pickWinner(3, () => 0)).toBe(0);
  });

  it('refuses an empty library', () => {
    expect(() => pickWinner(0)).toThrow();
  });
});

describe('buildReel', () => {
  const games = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];

  it('puts the winner in the winning slot and fills the whole strip', () => {
    for (const winner of games) {
      const reel = buildReel(games, winner, seeded(winner.charCodeAt(0)));
      expect(reel).toHaveLength(REEL_LENGTH);
      expect(reel[WINNER_SLOT]).toBe(winner);
    }
  });

  it('shows every game, repeating them when the library is small', () => {
    const reel = buildReel(['x', 'y'], 'y', seeded(3));
    expect(reel).toHaveLength(REEL_LENGTH);
    expect(reel.filter((g) => g === 'x').length).toBeGreaterThan(20);
    expect(reel.filter((g) => g === 'y').length).toBeGreaterThan(20);
  });

  it('never puts the same game next to itself when there are at least two', () => {
    for (let seed = 1; seed < 200; seed++) {
      for (const list of [games, ['x', 'y'], ['x', 'y', 'z']]) {
        const reel = buildReel(list, list[seed % list.length], seeded(seed));
        for (let i = 1; i < reel.length; i++) expect(reel[i]).not.toBe(reel[i - 1]);
      }
    }
  });

  it('keeps nearby covers different, including across the winner', () => {
    for (const size of [3, 5, 8, 12, 30]) {
      const list = Array.from({ length: size }, (_, i) => `g${i}`);
      const span = Math.min(size, VISIBLE_SLOTS);
      for (let seed = 1; seed < 60; seed++) {
        const reel = buildReel(list, list[seed % size], seeded(seed));
        for (let i = 0; i + span <= reel.length; i++) {
          expect(new Set(reel.slice(i, i + span)).size).toBe(span);
        }
      }
    }
  });

  it('uses every game when the library is large enough', () => {
    const list = Array.from({ length: 20 }, (_, i) => `g${i}`);
    const reel = buildReel(list, 'g0', seeded(5));
    expect(new Set(reel).size).toBeGreaterThan(15);
  });

  it('works with a single game', () => {
    const reel = buildReel(['solo'], 'solo');
    expect(reel).toHaveLength(REEL_LENGTH);
    expect(new Set(reel)).toEqual(new Set(['solo']));
  });

  it('returns an empty strip for an empty library', () => {
    expect(buildReel([], 'none')).toEqual([]);
  });
});

describe('spinProgress', () => {
  it('starts at 0, ends at 1 and never runs backwards', () => {
    expect(spinProgress(0)).toBe(0);
    expect(spinProgress(1)).toBe(1);
    let previous = 0;
    for (let t = 0; t <= 1; t += 0.01) {
      const p = spinProgress(t);
      expect(p).toBeGreaterThanOrEqual(previous);
      previous = p;
    }
  });

  it('covers most of the way early and crawls at the end', () => {
    expect(spinProgress(0.5)).toBeGreaterThan(0.9);
    expect(spinProgress(1) - spinProgress(0.9)).toBeLessThan(0.001);
  });

  it('clamps times outside the roll', () => {
    expect(spinProgress(-1)).toBe(0);
    expect(spinProgress(2)).toBe(1);
  });
});

describe('slotAt', () => {
  it('names the cover whose centre is closest to the marker', () => {
    expect(slotAt(0, 100)).toBe(0);
    expect(slotAt(49, 100)).toBe(0);
    expect(slotAt(51, 100)).toBe(1);
    expect(slotAt(5630, 100)).toBe(56);
  });
});

describe('isMostPlayed', () => {
  const games = [{ playtimeMinutes: 30 }, { playtimeMinutes: 900 }, { playtimeMinutes: null }, { playtimeMinutes: 120 }];

  it('is true only for the game with the most playtime', () => {
    expect(isMostPlayed(games[1], games)).toBe(true);
    expect(isMostPlayed(games[0], games)).toBe(false);
    expect(isMostPlayed(games[2], games)).toBe(false);
  });

  it('counts a tie for first place', () => {
    const tied = [{ playtimeMinutes: 50 }, { playtimeMinutes: 50 }];
    expect(isMostPlayed(tied[0], tied)).toBe(true);
  });

  it('is never true when nobody has played anything', () => {
    const none = [{ playtimeMinutes: 0 }, { playtimeMinutes: null }];
    expect(isMostPlayed(none[0], none)).toBe(false);
    expect(isMostPlayed(none[1], none)).toBe(false);
  });
});
