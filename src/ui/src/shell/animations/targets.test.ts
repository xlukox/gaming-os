import { expect, test } from 'vitest';
import { scatter } from './targets';

test('scatter gives the same number for the same seed, always between 0 and 1', () => {
  for (let seed = 0; seed < 200; seed++) {
    const value = scatter(seed);
    expect(value).toBe(scatter(seed));
    expect(value).toBeGreaterThanOrEqual(0);
    expect(value).toBeLessThan(1);
  }
});

test('scatter spreads neighbouring seeds apart', () => {
  const values = Array.from({ length: 50 }, (_, seed) => scatter(seed));
  expect(Math.min(...values)).toBeLessThan(0.2);
  expect(Math.max(...values)).toBeGreaterThan(0.8);
});
