import type { CSSProperties } from 'react';
import { layerClass, scatter, useFinish, useTargetBoxes, type Box, type EffectProps } from './targets';
import './freeze.css';

/** How long the target takes to freeze over. Kept in step with the animations in freeze.css. */
export const FREEZE_MS = 950;

/** A six-armed snowflake. */
function Flake({ style }: { style: CSSProperties }) {
  return (
    <svg className="frost-flake" viewBox="-10 -10 20 20" style={style}>
      {[0, 60, 120].map((angle) => (
        <g key={angle} transform={`rotate(${angle})`}>
          <line x1="0" y1="-9" x2="0" y2="9" />
          <path d="M-2.6 -6.4 L0 -4.4 L2.6 -6.4 M-2.6 6.4 L0 4.4 L2.6 6.4" />
        </g>
      ))}
    </svg>
  );
}

/** Ice spreading over one target from its corners, snowflakes settling on it and a cold shine. */
function Ice({ box, seed }: { box: Box; seed: number }) {
  const size = Math.max(14, Math.min(28, box.height * 0.18));
  const corners = [
    { left: 0, top: 0 },
    { left: box.width, top: 0 },
    { left: 0, top: box.height },
    { left: box.width, top: box.height },
  ];
  const extra = Math.max(2, Math.round(box.width / 60));
  const flakes = [
    ...corners,
    ...Array.from({ length: extra }, (_, i) => ({
      left: scatter(seed + i) * box.width,
      top: scatter(seed + i + 40) * box.height,
    })),
  ];
  return (
    <div className="fx-target frost-frame" style={box}>
      <span className="frost-ice" />
      <span className="frost-crystals" />
      <span className="frost-shine" />
      <span className="frost-rim" />
      {flakes.map((at, i) => (
        <Flake
          key={i}
          style={
            {
              left: at.left,
              top: at.top,
              '--size': `${i < 4 ? size : size * 0.65}px`,
              '--delay': `${i < 4 ? 0.05 * i : 0.25 + scatter(seed + i + 80) * 0.3}s`,
              '--turn': `${(scatter(seed + i + 90) - 0.5) * 120}deg`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** The targets freeze over with ice, then `onDone` is called. Purely decorative. */
export function FreezeFrost({ selectors, onDone, scope }: EffectProps) {
  const boxes = useTargetBoxes(selectors, scope);
  useFinish(onDone, FREEZE_MS);
  return (
    <div className={layerClass('frost-layer', scope)} aria-hidden="true">
      <div className="frost-dim" />
      <div className="frost-flash" />
      {boxes.map((box, index) => (
        <Ice key={index} box={box} seed={index * 23} />
      ))}
    </div>
  );
}
