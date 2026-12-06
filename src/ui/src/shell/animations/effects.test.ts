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
