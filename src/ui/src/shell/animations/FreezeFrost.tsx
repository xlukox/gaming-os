import { useId, type CSSProperties } from 'react';
import { layerClass, scatter, useFinish, useTargetBoxes, type Box, type EffectProps } from './targets';
import './freeze.css';

/** How long the target takes to freeze over. Kept in step with the animations in freeze.css. */
export const FREEZE_MS = 1150;

/**
 * Frost feathers creeping in from the edges of a box: each one a wobbly line with smaller side branches,
 * like ice growing on a cold window. Returns SVG paths in box coordinates. Repeatable for the same seed.
 */
export function frostPaths(width: number, height: number, seed: number): string[] {
  const count = Math.max(6, Math.round((width + height) / 45));
  const reach = Math.min(width, height) * 0.55 + 12;
  const paths: string[] = [];
  for (let i = 0; i < count; i++) {
    // Pick a point on the outline and point inwards, with a little random tilt.
    const along = scatter(seed + i) * 2 * (width + height);
    let x: number, y: number, angle: number;
    if (along < width) [x, y, angle] = [along, 0, Math.PI / 2];
    else if (along < width + height) [x, y, angle] = [width, along - width, Math.PI];
    else if (along < 2 * width + height) [x, y, angle] = [along - width - height, height, -Math.PI / 2];
    else [x, y, angle] = [0, along - 2 * width - height, 0];
    angle += (scatter(seed + i + 50) - 0.5) * 1.2;

    const length = reach * (0.45 + scatter(seed + i + 100) * 0.55);
    const steps = 5;
    let d = `M${x.toFixed(1)} ${y.toFixed(1)}`;
    for (let s = 1; s <= steps; s++) {
      angle += (scatter(seed + i * 7 + s) - 0.5) * 0.7;
      const step = length / steps;
      x += Math.cos(angle) * step;
      y += Math.sin(angle) * step;
      d += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
      // Side feathers, shorter the further in they grow, alternating sides with some missing.
      if (scatter(seed + i * 11 + s) > 0.3) {
        const side = s % 2 === 0 ? 1 : -1;
        const twig = step * (1.3 - s / steps) * (0.6 + scatter(seed + i * 13 + s) * 0.6);
        const a = angle + side * (0.7 + scatter(seed + i * 17 + s) * 0.5);
        d += ` M${x.toFixed(1)} ${y.toFixed(1)} l${(Math.cos(a) * twig).toFixed(1)} ${(Math.sin(a) * twig).toFixed(1)}`;
        d += ` M${x.toFixed(1)} ${y.toFixed(1)}`;
      }
    }
    paths.push(d);
  }
  return paths;
}

/** An imperfect snowflake: arms of uneven length, slightly bent, with a random number of side twigs. */
export function flakePath(seed: number): string {
  let d = '';
  for (let arm = 0; arm < 6; arm++) {
    const angle = (arm * Math.PI) / 3 + (scatter(seed + arm) - 0.5) * 0.25;
    const length = 6 + scatter(seed + arm + 10) * 3.5;
    const [cx, cy] = [Math.cos(angle), Math.sin(angle)];
    d += `M0 0 L${(cx * length).toFixed(2)} ${(cy * length).toFixed(2)} `;
    const twigs = 1 + Math.floor(scatter(seed + arm + 20) * 2.5);
    for (let t = 0; t < twigs; t++) {
      const at = length * (0.35 + t * 0.25 + scatter(seed + arm * 3 + t) * 0.1);
      const size = (length - at) * (0.5 + scatter(seed + arm * 5 + t) * 0.4);
      const [bx, by] = [cx * at, cy * at];
      for (const side of [-1, 1]) {
        const a = angle + side * 1.0;
        d += `M${bx.toFixed(2)} ${by.toFixed(2)} l${(Math.cos(a) * size).toFixed(2)} ${(Math.sin(a) * size).toFixed(2)} `;
      }
    }
  }
  return d.trim();
}

/** Frost creeping over one target from its edges, frosted grain, and a few uneven flakes landing on it. */
function Ice({ box, seed }: { box: Box; seed: number }) {
  const grain = useId().replace(/:/g, '');
  const size = Math.max(12, Math.min(26, box.height * 0.2));
  const flakes = 2 + Math.round(scatter(seed) * 2 + box.width / 220);
  return (
    <div className="fx-target frost-frame" style={box}>
      <span className="frost-ice" />
      <svg className="frost-grain" width={box.width} height={box.height}>
        <filter id={grain} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" seed={seed % 97} />
          <feColorMatrix values="0 0 0 0 0.92  0 0 0 0 0.97  0 0 0 0 1  0 0 0 2.6 -1.35" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#${grain})`} />
      </svg>
      <svg className="frost-feathers" width={box.width} height={box.height}>
        {frostPaths(box.width, box.height, seed).map((d, i) => (
          <path
            key={i}
            d={d}
            pathLength={1}
            style={{ '--delay': `${scatter(seed + i + 300) * 0.25}s` } as CSSProperties}
          />
        ))}
      </svg>
      <span className="frost-shine" />
      {Array.from({ length: flakes }, (_, i) => {
        const r = scatter(seed + i + 400);
        const style = {
          left: `${8 + scatter(seed + i + 410) * 84}%`,
          top: `${10 + scatter(seed + i + 420) * 80}%`,
          '--size': `${size * (0.55 + r * 0.7)}px`,
          '--delay': `${0.3 + scatter(seed + i + 430) * 0.4}s`,
          '--turn': `${(scatter(seed + i + 440) - 0.5) * 160}deg`,
          '--fall': `${-20 - r * 30}px`,
          '--blur': `${r < 0.3 ? 1 : 0}px`,
        } as CSSProperties;
        return (
          <svg key={i} className="frost-flake" viewBox="-11 -11 22 22" style={style}>
            <path d={flakePath(seed + i * 37)} />
          </svg>
        );
      })}
    </div>
  );
}

/** The targets frost over like a cold window, then `onDone` is called. Purely decorative. */
export function FreezeFrost({ selectors, onDone, scope }: EffectProps) {
  const boxes = useTargetBoxes(selectors, scope);
  useFinish(onDone, FREEZE_MS);
  return (
    <div className={layerClass('frost-layer', scope)} aria-hidden="true">
      <div className="frost-dim" />
      <div className="frost-breath" />
      {boxes.map((box, index) => (
        <Ice key={index} box={box} seed={index * 23 + 5} />
      ))}
    </div>
  );
}
