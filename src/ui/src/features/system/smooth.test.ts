import { expect, test } from 'vitest';
import { sparkPath } from './smooth';

test('the graph ends at the right edge and rounds the corners between samples', () => {
  // height 32: 0 % sits at y 30, 100 % at y 4.
  expect(sparkPath([0, 100, 0], 140, 32, 10)).toBe('M120,30 Q130,4 135,17 L140,30');
  expect(sparkPath([50, 50], 140, 32, 70)).toBe('M70,17 L140,17');
  expect(sparkPath([42], 140, 32, 10)).toBe('');
});
