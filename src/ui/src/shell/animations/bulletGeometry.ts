import { scatter, type Box } from './targets';

/** A point relative to the hole's centre, or to the target's top-left corner. */
export interface Point {
  x: number;
  y: number;
}

/** How far outside the target the cut-out mask reaches, so the target's own glow and shadow are not cut off. */
export const MASK_PAD = 120;

/** Size of a bullet hole for a target of this size, in px: small on buttons, a little larger on big cards. */
export function holeRadius(box: Pick<Box, 'width' | 'height'>): number {
  return Math.max(5, Math.min(11, Math.min(box.width, box.height) * 0.05));
}

/** Torn outline of one hole: a ring of points at an uneven distance from the centre, so no hole is a perfect circle. */
export function holeOutline(seed: number, radius: number, points = 13): Point[] {
  return Array.from({ length: points }, (_, i) => {
    const angle = ((i + scatter(seed + i * 5) * 0.6) / points) * Math.PI * 2;
    const r = radius * (0.7 + scatter(seed + i * 11 + 3) * 0.3);
    return { x: Math.cos(angle) * r, y: Math.sin(angle) * r };
  });
}

/** SVG path of an outline placed at `centre`. */
export function outlinePath(outline: Point[], centre: Point = { x: 0, y: 0 }): string {
  return (
    outline
      .map((p, i) => `${i ? 'L' : 'M'}${(centre.x + p.x).toFixed(1)},${(centre.y + p.y).toFixed(1)}`)
      .join('') + 'Z'
  );
}

/**
 * Cracks running out of a hole: a few jagged lines starting at its edge.
 * Each is an SVG path relative to the hole's centre.
 */
export function crackPaths(seed: number, radius: number): string[] {
  const count = 3 + Math.floor(scatter(seed + 40) * 3);
  return Array.from({ length: count }, (_, i) => {
    let angle = ((i + scatter(seed + i * 13 + 41)) / count) * Math.PI * 2;
    let r = radius * 0.9;
    const length = radius * (1.2 + scatter(seed + i * 17 + 42) * 1.8);
    let path = `M${(Math.cos(angle) * r).toFixed(1)},${(Math.sin(angle) * r).toFixed(1)}`;
    for (let step = 1; step <= 3; step++) {
      angle += (scatter(seed + i * 19 + step) - 0.5) * 0.5;
      r += length / 3;
      path += `L${(Math.cos(angle) * r).toFixed(1)},${(Math.sin(angle) * r).toFixed(1)}`;
    }
    return path;
  });
}

/**
 * A mask image for the target with the holes cut out: opaque everywhere except inside the holes,
 * where the target becomes see-through. Reaches MASK_PAD px past every edge of the target.
 */
export function holeMask(box: Pick<Box, 'width' | 'height'>, holes: { centre: Point; outline: Point[] }[]): string {
  const w = box.width + MASK_PAD * 2;
  const h = box.height + MASK_PAD * 2;
  const cuts = holes
    .map((hole) => outlinePath(hole.outline, { x: hole.centre.x + MASK_PAD, y: hole.centre.y + MASK_PAD }))
    .join('');
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
    `<path fill-rule="evenodd" fill="#000" d="M0,0H${w}V${h}H0Z${cuts}"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

