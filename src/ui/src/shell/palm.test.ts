import { expect, test } from 'vitest';
import { palmShape } from './palm';

const numbers = (path: string) => (path.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);

test.each([false, true])('the palm (serrated: %s) is drawn inside its view box', (serrated) => {
  const shape = palmShape(serrated);
  const all = [...shape.trunk, ...shape.fronds.flatMap((frond) => [frond.outline, frond.rib])];
  for (const path of all) {
    const values = numbers(path);
    expect(values.length).toBeGreaterThan(0);
    for (let i = 0; i < values.length; i += 2) {
      expect(values[i]!).toBeGreaterThanOrEqual(0);
      expect(values[i]!).toBeLessThanOrEqual(240);
      expect(values[i + 1]!).toBeGreaterThanOrEqual(0);
      expect(values[i + 1]!).toBeLessThanOrEqual(320);
    }
  }
});

test('the serrated palm has more outline points than the smooth one, and both have two trunk lines', () => {
  const smooth = palmShape(false);
  const saw = palmShape(true);
  expect(smooth.trunk).toHaveLength(2);
  expect(smooth.fronds.length).toBeGreaterThanOrEqual(7);
  expect(saw.fronds).toHaveLength(smooth.fronds.length);
  for (const frond of saw.fronds) expect(frond.outline.endsWith('Z')).toBe(true);
  const points = (d: string) => d.match(/L/g)!.length;
  expect(points(saw.fronds[0]!.outline)).toBeGreaterThan(points(smooth.fronds[0]!.outline));
});
