import { expect, test } from 'vitest';
import { MASK_PAD, crackPaths, holeMask, holeOutline, holeRadius } from './bulletGeometry';

test('holes are larger on big cards but stay within limits', () => {
  expect(holeRadius({ width: 60, height: 30 })).toBe(5);
  expect(holeRadius({ width: 2000, height: 1000 })).toBe(11);
  expect(holeRadius({ width: 400, height: 200 })).toBeCloseTo(10);
});

test('a hole outline is ragged but stays inside its radius', () => {
  const outline = holeOutline(7, 10);
  const distances = outline.map((p) => Math.hypot(p.x, p.y));
  expect(outline).toHaveLength(13);
  expect(Math.max(...distances)).toBeLessThanOrEqual(10);
  expect(Math.min(...distances)).toBeGreaterThanOrEqual(7);
  expect(Math.max(...distances) - Math.min(...distances)).toBeGreaterThan(0.5);
});

test('cracks start at the edge of the hole and run outwards', () => {
  const cracks = crackPaths(3, 8);
  expect(cracks.length).toBeGreaterThanOrEqual(3);
  expect(cracks.length).toBeLessThanOrEqual(5);
  for (const crack of cracks) expect(crack).toMatch(/^M-?[\d.]+,-?[\d.]+(L-?[\d.]+,-?[\d.]+){3}$/);
});

test('the mask covers the target with padding and cuts one shape per hole', () => {
  const holes = [
    { centre: { x: 20, y: 30 }, outline: holeOutline(1, 6) },
    { centre: { x: 80, y: 10 }, outline: holeOutline(2, 6) },
  ];
  const svg = decodeURIComponent(holeMask({ width: 100, height: 50 }, holes));
  expect(svg).toContain(`width="${100 + MASK_PAD * 2}"`);
  expect(svg).toContain(`height="${50 + MASK_PAD * 2}"`);
  expect(svg).toContain('evenodd');
  expect(svg.match(/Z/g)).toHaveLength(3); // the outer rectangle and two holes
});
