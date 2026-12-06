import type { CSSProperties } from 'react';
import { layerClass, scatter, useFinish, useTargetBoxes, type Box, type EffectProps } from './targets';
import './fire.css';

/** How long the fire burns. Kept in step with the animations in fire.css. */
export const FIRE_MS = 1250;

/**
 * Where the flames of one target start: mostly along the bottom edge, fewer up the lower half of the sides.
 * Each point is a fraction of the box (0..1). Repeatable for the same seed.
 */
export function fireSources(box: Box, seed: number): { x: number; y: number; scale: number }[] {
  const bottom = Math.max(18, Math.round(box.width / 5));
  const side = Math.max(3, Math.round(box.height / 14));
  const points: { x: number; y: number; scale: number }[] = [];
  for (let i = 0; i < bottom; i++) {
    // Bigger flames in the middle of the edge, smaller towards the corners, like a real fire bed.
    const x = (i + scatter(seed + i)) / bottom;
    const middle = 1 - Math.abs(x - 0.5) * 1.2;
    points.push({ x, y: 1, scale: 0.6 + middle * 0.6 + scatter(seed + i + 500) * 0.3 });
  }
  for (let i = 0; i < side * 2; i++) {
    const left = i % 2 === 0;
    const y = 1 - scatter(seed + i + 900) * 0.55;
    points.push({ x: left ? 0 : 1, y, scale: 0.35 + (y - 0.45) * 0.7 });
  }
  return points;
}

/** Flames licking up one target: many glowing blobs rising and shrinking, smoke above them and embers. */
function Blaze({ box, seed }: { box: Box; seed: number }) {
  // Flame blobs are sized from the target so a small button and a big card both burn convincingly.
  const unit = Math.max(22, Math.min(60, Math.min(box.height * 0.9, box.width / 4)));
  const sources = fireSources(box, seed);
  const embers = Math.max(6, Math.round(box.width / 28));
  return (
    <div className="fx-target fire-frame" style={box}>
      <span className="fire-heat" />
      <span className="fire-scorch" />
      <div className="fire-body">
        <span className="fire-bed" />
        {sources.map((p, i) => {
          const r = scatter(seed + i + 100);
          const size = unit * p.scale * (0.8 + r * 0.5);
          const style = {
            left: `${p.x * 100}%`,
            top: `${p.y * 100}%`,
            '--size': `${size}px`,
            '--rise': `${-size * (1.3 + scatter(seed + i + 200) * 1.1)}px`,
            '--drift': `${(scatter(seed + i + 300) - 0.5) * size * 0.8}px`,
            '--dur': `${0.45 + scatter(seed + i + 400) * 0.35}s`,
            '--delay': `${-scatter(seed + i + 450) * 0.8}s`,
          } as CSSProperties;
          return <span key={i} className="fire-tongue" style={style} />;
        })}
      </div>
      {Array.from({ length: Math.max(4, Math.round(box.width / 45)) }, (_, i) => {
        const style = {
          left: `${scatter(seed + i + 600) * 100}%`,
          '--size': `${unit * (1 + scatter(seed + i + 650))}px`,
          '--rise': `${-unit * (3.5 + scatter(seed + i + 700) * 2)}px`,
          '--drift': `${(scatter(seed + i + 750) - 0.5) * unit * 2}px`,
          '--delay': `${0.2 + scatter(seed + i + 800) * 0.4}s`,
        } as CSSProperties;
        return <span key={i} className="fire-smoke" style={style} />;
      })}
      {Array.from({ length: embers }, (_, i) => {
        const r = scatter(seed + i + 1000);
        const style = {
          left: `${scatter(seed + i + 1100) * 100}%`,
          '--rise': `${-unit * (3 + r * 3)}px`,
          '--drift': `${(scatter(seed + i + 1200) - 0.5) * unit * 2.5}px`,
          '--delay': `${0.15 + r * 0.6}s`,
          '--dur': `${0.6 + scatter(seed + i + 1300) * 0.4}s`,
        } as CSSProperties;
        return <span key={i} className="fire-ember" style={style} />;
      })}
    </div>
  );
}

/** Fire catches along the targets, flickers and dies down, then calls `onDone`. Purely decorative. */
export function FireBurst({ selectors, onDone, scope }: EffectProps) {
  const boxes = useTargetBoxes(selectors, scope);
  useFinish(onDone, FIRE_MS);
  return (
    <div className={layerClass('fire-layer', scope)} aria-hidden="true">
      <div className="fire-dim" />
      {boxes.map((box, index) => (
        <Blaze key={index} box={box} seed={index * 17} />
      ))}
    </div>
  );
}
