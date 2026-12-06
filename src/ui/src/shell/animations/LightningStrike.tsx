import type { CSSProperties } from 'react';
import { layerClass, scatter, useFinish, useTargetBoxes, type Box, type EffectProps } from './targets';
import './lightning.css';

/** How long the storm lasts. Kept in step with lightning.css. */
export const LIGHTNING_MS = 1250;

/** How many bolts hit each target, one after another. */
const HITS = 3;
/** How many short sparks crackle out of each target's sides. */
const ARCS = 4;

/** A jagged line from (x0, y0) to (x1, y1), as an SVG path. */
export function boltPath(x0: number, y0: number, x1: number, y1: number, seed: number, segments = 9): string {
  const length = Math.hypot(x1 - x0, y1 - y0);
  const points = [`M${x0.toFixed(1)} ${y0.toFixed(1)}`];
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const jitter = (scatter(seed + i) - 0.5) * length * 0.14;
    points.push(`L${(x0 + (x1 - x0) * t + jitter).toFixed(1)} ${(y0 + (y1 - y0) * t).toFixed(1)}`);
  }
  points.push(`L${x1.toFixed(1)} ${y1.toFixed(1)}`);
  return points.join(' ');
}

/** A bolt from (x0, y0) to (x1, y1) plus side branches, as SVG paths; the first path is the main bolt. */
export function boltWithBranches(x0: number, y0: number, x1: number, y1: number, seed: number): string[] {
  const paths = [boltPath(x0, y0, x1, y1, seed)];
  const branches = 1 + Math.round(scatter(seed + 40) * 2);
  for (let b = 0; b < branches; b++) {
    const t = 0.25 + scatter(seed + 50 + b) * 0.5;
    const fx = x0 + (x1 - x0) * t;
    const fy = y0 + (y1 - y0) * t;
    const side = scatter(seed + 60 + b) > 0.5 ? 1 : -1;
    const span = Math.max(40, Math.abs(y1 - y0) * 0.3);
    paths.push(boltPath(fx, fy, fx + side * span * 0.8, fy + span, seed + 70 + b * 9, 5));
  }
  return paths;
}

/** One bolt drawn as a glow and a white core, appearing after `delay` seconds. */
function Bolt({ paths, delay }: { paths: string[]; delay: number }) {
  return (
    <g className="bolt" style={{ '--delay': `${delay}s` } as CSSProperties}>
      {paths.map((d, i) => (
        <g key={i} className={i === 0 ? undefined : 'branch'}>
          <path className="bolt-glow" d={d} />
          <path className="bolt-core" d={d} />
        </g>
      ))}
    </g>
  );
}

/** Several bolts hitting one target in quick succession, sparks round its edge and a burst at each hit. */
function Strikes({ box, seed }: { box: Box; seed: number }) {
  const hits = Array.from({ length: HITS }, (_, i) => {
    const x = box.left + box.width * ((i + 0.25 + scatter(seed + i) * 0.5) / HITS);
    // Bolts come out of the air a little above the target, not from the top of the screen.
    const startY = box.top - (90 + box.height * 0.5 + scatter(seed + i + 30) * 50);
    const startX = x + (scatter(seed + i + 10) - 0.5) * Math.min(120, box.width * 0.6);
    const delay = 0.12 + i * 0.16 + scatter(seed + i + 20) * 0.08;
    return { x, delay, paths: boltWithBranches(startX, startY, x, box.top, seed + i * 100) };
  });
  const arcs = Array.from({ length: ARCS }, (_, i) => {
    const right = i % 2 === 1;
    const x0 = right ? box.left + box.width : box.left;
    const y0 = box.top + box.height * (0.2 + scatter(seed + i + 40) * 0.6);
    const length = 30 + scatter(seed + i + 50) * 35;
    const y1 = y0 + (scatter(seed + i + 60) - 0.5) * length;
    const delay = 0.2 + scatter(seed + i + 70) * 0.55;
    return { delay, paths: [boltPath(x0, y0, x0 + (right ? length : -length), y1, seed + i * 13 + 400, 5)] };
  });
  return (
    <>
      <svg className="bolt-svg">
        {hits.map((hit, i) => (
          <Bolt key={i} paths={hit.paths} delay={hit.delay} />
        ))}
        {arcs.map((arc, i) => (
          <g key={i} className="arc">
            <Bolt paths={arc.paths} delay={arc.delay} />
          </g>
        ))}
      </svg>
      <div className="fx-target bolt-frame" style={box}>
        <span className="bolt-charge" />
        <svg className="bolt-edge">
          <rect x="1" y="1" width={Math.max(0, box.width - 2)} height={Math.max(0, box.height - 2)} rx="8" />
        </svg>
        {hits.map((hit, i) => (
          <span
            key={i}
            className="bolt-impact"
            style={{ left: hit.x - box.left, '--delay': `${hit.delay}s` } as CSSProperties}
          />
        ))}
      </div>
    </>
  );
}

/** A storm of bolts strikes the targets from just above them, then `onDone` is called. Purely decorative. */
export function LightningStrike({ selectors, onDone, scope }: EffectProps) {
  const boxes = useTargetBoxes(selectors, scope);
  useFinish(onDone, LIGHTNING_MS);
  return (
    <div className={layerClass('bolt-layer', scope)} aria-hidden="true">
      <div className="bolt-dim" />
      <div className="bolt-flash" />
      {boxes.map((box, index) => (
        <Strikes key={index} box={box} seed={index * 31} />
      ))}
    </div>
  );
}
