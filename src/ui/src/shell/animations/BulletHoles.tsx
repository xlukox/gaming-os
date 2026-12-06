import type { CSSProperties } from 'react';
import { layerClass, scatter, useFinish, useTargetBoxes, type Box, type EffectProps } from './targets';
import './bullets.css';

/** How long the whole scene lasts: the shots, then the bullets falling. Kept in step with bullets.css. */
export const BULLETS_MS = 2200;

/** One bullet hole: a muzzle flash, the dark hole with its cracks, and the bullet that drops away afterwards. */
function Shot({ left, top, delay, seed, drop }: { left: number; top: number; delay: number; seed: number; drop: number }) {
  return (
    <span
      className="bh-shot"
      style={
        {
          left,
          top,
          '--delay': `${delay}s`,
          '--fall-delay': `${delay + 0.75 + scatter(seed + 5) * 0.35}s`,
          '--drop': `${drop}px`,
          '--drift': `${(scatter(seed + 9) - 0.5) * 36}px`,
          '--spin': `${(scatter(seed + 13) - 0.5) * 900}deg`,
          '--tilt': `${scatter(seed + 21) * 360}deg`,
        } as CSSProperties
      }
    >
      <span className="bh-flash" />
      <span className="bh-hole" />
      <span className="bh-bullet" />
    </span>
  );
}

/** Shots land on one target, one after another. */
function Riddled({ box, seed }: { box: Box; seed: number }) {
  const count = Math.max(4, Math.min(8, Math.round((box.width * box.height) / 9000) + 3));
  const shots = Array.from({ length: count }, (_, i) => ({
    left: (0.1 + scatter(seed + i * 3) * 0.8) * box.width,
    top: (0.1 + scatter(seed + i * 3 + 1) * 0.8) * box.height,
    delay: 0.12 + i * (0.7 / count) + scatter(seed + i + 60) * 0.05,
  }));
  return (
    <div className="fx-target bh-frame" style={box}>
      {shots.map((shot, i) => (
        <Shot key={i} {...shot} seed={seed + i * 7} drop={box.height - shot.top + 40} />
      ))}
    </div>
  );
}

/** The targets are shot at and keep their bullet holes, then the bullets fall off. Purely decorative. */
export function BulletHoles({ selectors, onDone, scope }: EffectProps) {
  const boxes = useTargetBoxes(selectors, scope);
  useFinish(onDone, BULLETS_MS);
  return (
    <div className={layerClass('bh-layer', scope)} aria-hidden="true">
      <div className="bh-dim" />
      {boxes.map((box, index) => (
        <Riddled key={index} box={box} seed={index * 31 + 3} />
      ))}
    </div>
  );
}
