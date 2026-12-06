import type { CSSProperties } from 'react';
import { layerClass, scatter, useFinish, useTargetBoxes, type Box, type EffectProps } from './targets';
import './fire.css';

/** How long the flames burn. Kept in step with the animations in fire.css. */
export const FIRE_MS = 950;

/** Flames along the bottom edge of one target and sparks rising out of them. */
function Blaze({ box, seed }: { box: Box; seed: number }) {
  // About one flame per 22 px of width, so a small button and a big card both look evenly lit.
  const flames = Math.max(5, Math.round(box.width / 22));
  const sparks = Math.max(6, Math.round(box.width / 30));
  // Flames rise well above a small button, but only up to about two thirds of a tall card.
  const tall = Math.max(box.height * 0.7, Math.min(box.height * 2.4, 100));
  return (
    <div className="fx-target fire-frame" style={box}>
      <span className="fire-heat" />
      {Array.from({ length: flames }, (_, i) => {
        const r = scatter(seed + i);
        const style = {
          '--x': `${((i + 0.5) / flames) * 100}%`,
          '--w': `${(box.width / flames) * (1.7 + r * 0.8)}px`,
          '--h': `${tall * (0.55 + scatter(seed + i + 50) * 0.45)}px`,
          '--delay': `${r * 0.18}s`,
          '--sway': `${(r - 0.5) * 10}px`,
        } as CSSProperties;
        return <span key={i} className="fire-flame" style={style} />;
      })}
      {Array.from({ length: sparks }, (_, i) => {
        const r = scatter(seed + i + 100);
        const style = {
          '--x': `${scatter(seed + i + 200) * 100}%`,
          '--rise': `${-(tall * (0.9 + r))}px`,
          '--drift': `${(scatter(seed + i + 300) - 0.5) * 40}px`,
          '--delay': `${0.15 + r * 0.35}s`,
        } as CSSProperties;
        return <span key={i} className="fire-spark" style={style} />;
      })}
      <span className="fire-edge" />
    </div>
  );
}

/** Fire flares up along the targets and burns out, then calls `onDone`. Purely decorative. */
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
