import type { CSSProperties } from 'react';
import { useT } from '../settings';
import { layerClass, scatter, useFinish, useTargetBoxes, type Box, type EffectProps } from './targets';
import './levelup.css';

/** How long the celebration lasts. Kept in step with levelup.css. */
export const LEVEL_UP_MS = 1600;

const SPARKS = 18;
const STARS = 10;
const ARROWS = 3;

/** Whether the big title fits above the target; otherwise it goes below. */
export function titleAbove(box: Box) {
  return box.top > 70;
}

/** Rising chevrons on one side of the target. */
function Arrows({ side }: { side: 'left' | 'right' }) {
  return (
    <span className={`lvl-arrows ${side}`}>
      {Array.from({ length: ARROWS }, (_, i) => (
        <span key={i} className="lvl-arrow" style={{ '--delay': `${0.35 + i * 0.12}s` } as CSSProperties} />
      ))}
    </span>
  );
}

/** The celebration around one target: rings, sparks, stars, arrows and the LEVEL UP titles. No glow on the target itself. */
function Burst({ box, seed, title, badge }: { box: Box; seed: number; title: string; badge: string }) {
  const reach = Math.max(80, Math.max(box.width, box.height) * 0.85);
  return (
    <div className="fx-target lvl-frame" style={box}>
      <span className="lvl-ring" />
      <span className="lvl-ring late" />
      {Array.from({ length: SPARKS }, (_, i) => {
        const angle = (Math.PI * 2 * i) / SPARKS + scatter(seed + i) * 0.4;
        const distance = reach * (0.6 + scatter(seed + i + 40) * 0.6);
        const style = {
          '--dx': `${Math.cos(angle) * distance}px`,
          '--dy': `${Math.sin(angle) * distance}px`,
          '--delay': `${0.2 + scatter(seed + i + 80) * 0.12}s`,
        } as CSSProperties;
        return <span key={i} className="lvl-spark" style={style} />;
      })}
      {Array.from({ length: STARS }, (_, i) => {
        // Stars twinkle in a loose oval around the target.
        const angle = (Math.PI * 2 * i) / STARS + scatter(seed + i + 120) * 0.5;
        const style = {
          left: `${50 + Math.cos(angle) * (62 + scatter(seed + i + 130) * 25)}%`,
          top: `${50 + Math.sin(angle) * (85 + scatter(seed + i + 140) * 50)}%`,
          '--size': `${10 + scatter(seed + i + 150) * 14}px`,
          '--delay': `${0.3 + scatter(seed + i + 160) * 0.5}s`,
        } as CSSProperties;
        return <span key={i} className="lvl-star" style={style} />;
      })}
      <Arrows side="left" />
      <Arrows side="right" />
      <span className="lvl-badge left">{badge}</span>
      <span className="lvl-badge right">{badge}</span>
      <span className={titleAbove(box) ? 'lvl-title' : 'lvl-title below'}>{title}</span>
    </div>
  );
}

/** The targets level up in a big golden celebration, then `onDone` is called. Purely decorative. */
export function LevelUp({ selectors, onDone, scope }: EffectProps) {
  const t = useT();
  const boxes = useTargetBoxes(selectors, scope);
  useFinish(onDone, LEVEL_UP_MS);
  return (
    <div className={layerClass('lvl-layer', scope)} aria-hidden="true">
      <div className="lvl-dim" />
      {boxes.map((box, index) => (
        <Burst key={index} box={box} seed={index * 19} title={t('fx.levelUp')} badge={t('fx.levelUpBadge')} />
      ))}
    </div>
  );
}
