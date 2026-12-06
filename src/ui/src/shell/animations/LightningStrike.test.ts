import { expect, test } from 'vitest';
import { boltPath } from './LightningStrike';

test('a bolt starts and ends exactly at the given points', () => {
  const path = boltPath(10, -10, 200, 300, 7);
  expect(path.startsWith('M10.0 -10.0')).toBe(true);
  expect(path.endsWith('L200.0 300.0')).toBe(true);
});

test('a bolt has one corner per segment and is the same every time for the same seed', () => {
  const path = boltPath(0, 0, 0, 100, 3, 6);
  expect(path.match(/L/g)).toHaveLength(6);
  expect(boltPath(0, 0, 0, 100, 3, 6)).toBe(path);
});
