import { useEffect, useRef, useState } from 'react';

/**
 * SVG path through the samples (0–100) as a soft curve: straight segments to the midpoints,
 * each corner rounded by a quadratic curve. The last sample sits at the right edge, `step` apart.
 */
export function sparkPath(samples: number[], width: number, height: number, step: number): string {
  const points = samples.map((v, i) => [
    width - (samples.length - 1 - i) * step,
    height - 2 - (v / 100) * (height - 6),
  ]);
  if (points.length < 2) return '';
  const r = (n: number) => Math.round(n * 10) / 10;
  let d = `M${r(points[0][0])},${r(points[0][1])}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i];
    const [nx, ny] = points[i + 1];
    d += ` Q${r(x)},${r(y)} ${r((x + nx) / 2)},${r((y + ny) / 2)}`;
  }
  const [lx, ly] = points[points.length - 1];
  return `${d} L${r(lx)},${r(ly)}`;
}

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** The value glides to each new target over `ms`, so numbers count up and down instead of jumping. */
export function useTween(target: number | null | undefined, ms: number): number | null {
  const [shown, setShown] = useState(target ?? null);
  const from = useRef(shown);
  useEffect(() => {
    if (target == null || from.current == null || reducedMotion()) {
      from.current = target ?? null;
      setShown(target ?? null);
      return;
    }
    const start = performance.now();
    const begin = from.current;
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, (now - start) / ms);
      const eased = 1 - (1 - t) ** 3; // ease-out
      from.current = begin + (target - begin) * eased;
      setShown(from.current);
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [target, ms]);
  return shown;
}
