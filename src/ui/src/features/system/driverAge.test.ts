import { expect, test } from 'vitest';
import { isDriverOld } from './driverAge';

test('a driver older than 90 days is old', () => {
  const now = new Date('2026-12-05T12:00:00Z');
  expect(isDriverOld('2026-11-21', now)).toBe(false);
  expect(isDriverOld('2026-09-06', now)).toBe(false); // 90 days
  expect(isDriverOld('2026-09-05', now)).toBe(true);
  expect(isDriverOld('2025-01-01', now)).toBe(true);
  expect(isDriverOld(null, now)).toBe(false);
});
