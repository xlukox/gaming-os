import { useContext, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { MASK_PAD, crackPaths, holeMask, holeOutline, holeRadius, outlinePath, type Point } from './bulletGeometry';
import { FxSpeed, layerClass, scatter, useFinish, useTargets, type Box, type EffectProps, type Target } from './targets';
import './bullets.css';

/** How long the whole scene lasts: the shots, then a short moment to see the holes. Kept in step with bullets.css. */
export const BULLETS_MS = 1300;

interface Shot {
  centre: Point;
  outline: Point[];
  radius: number;
  cracks: string[];
  delay: number;
  seed: number;
}

/** Where the shots land on one target, and when. */
function planShots(box: Box, seed: number): Shot[] {
  const count = Math.max(4, Math.min(7, Math.round((box.width * box.height) / 12000) + 3));
  const radius = holeRadius(box);
  return Array.from({ length: count }, (_, i) => {
    const s = seed + i * 7;
    return {
      centre: {
        x: (0.12 + scatter(s) * 0.76) * box.width,
        y: (0.15 + scatter(s + 1) * 0.7) * box.height,
      },
      outline: holeOutline(s, radius),
      radius,
      cracks: crackPaths(s, radius),
      delay: 0.12 + i * (0.75 / count) + scatter(s + 60) * 0.05,
      seed: s,
    };
  });
}

/**
 * Cuts the holes that have been shot so far out of the target itself, so it really is see-through there.
 * The target gets its own look back when the animation ends.
 */
function useCutOut(target: Target, shots: Shot[]) {
  const [fired, setFired] = useState(0);
  const speed = useContext(FxSpeed);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setFired(shots.length);
      return;
    }
    const timers = shots.map((shot, i) => setTimeout(() => setFired(i + 1), (shot.delay * 1000) / speed));
    return () => timers.forEach(clearTimeout);
  }, [shots, speed]);

  useEffect(() => {
    const style = target.element.style;
    const saved = ['mask-image', 'mask-size', 'mask-position', 'mask-repeat', 'mask-origin', 'mask-clip'].map(
      (name) => [name, style.getPropertyValue(name)] as const,
    );
    return () => saved.forEach(([name, value]) => style.setProperty(name, value));
  }, [target]);

  useEffect(() => {
    if (fired === 0) return;
    const style = target.element.style;
    style.setProperty('mask-image', holeMask(target.box, shots.slice(0, fired)));
    style.setProperty('mask-size', `${target.box.width + MASK_PAD * 2}px ${target.box.height + MASK_PAD * 2}px`);
    style.setProperty('mask-position', `-${MASK_PAD}px -${MASK_PAD}px`);
    style.setProperty('mask-repeat', 'no-repeat');
    style.setProperty('mask-origin', 'border-box');
    style.setProperty('mask-clip', 'no-clip');
  }, [fired, target, shots]);
}

/** The torn edge, soot, cracks and the inner wall around one hole. The hole itself is cut out of the target. */
function HoleEdge({ shot, index }: { shot: Shot; index: number }) {
  const size = shot.radius * 7;
  const id = `bh-clip-${index}-${shot.seed}`;
  const hole = outlinePath(shot.outline);
  // The inner wall: the hole's top edge seen at a slight angle, as if looking through a thick card.
  const r = shot.radius * 2;
  const wall = `M${-r},${-r}H${r}V${r}H${-r}Z` + outlinePath(shot.outline, { x: 0.15 * shot.radius, y: shot.radius * 0.5 });
  const lip = outlinePath(shot.outline.map((p) => ({ x: p.x * 1.18, y: p.y * 1.18 })));
  return (
    <svg
      className="bh-edge"
      viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`}
      style={
        {
          left: shot.centre.x - size / 2,
          top: shot.centre.y - size / 2,
          width: size,
          height: size,
          '--delay': `${shot.delay}s`,
        } as CSSProperties
      }
    >
      <defs>
        <clipPath id={id}>
          <path d={hole} />
        </clipPath>
      </defs>
      <circle className="bh-soot" r={shot.radius * 2.6} />
      {shot.cracks.map((d) => (
        <g key={d}>
          <path className="bh-crack-light" d={d} transform="translate(0.6 0.6)" />
          <path className="bh-crack" d={d} />
        </g>
      ))}
      <path className="bh-lip" d={lip} />
      <path className="bh-rim" d={hole} />
      <g clipPath={`url(#${id})`}>
        <path className="bh-inner" d={hole} />
        <path className="bh-wall" d={wall} fillRule="evenodd" />
      </g>
    </svg>
  );
}

function Riddled({ target, seed }: { target: Target; seed: number }) {
  const shots = useMemo(() => planShots(target.box, seed), [target, seed]);
  useCutOut(target, shots);
  return (
    <div className="fx-target bh-frame" style={target.box}>
      {shots.map((shot, i) => (
        <span key={i} className="bh-flash" style={{ left: shot.centre.x, top: shot.centre.y, '--delay': `${shot.delay}s` } as CSSProperties} />
      ))}
      {shots.map((shot, i) => (
        <HoleEdge key={i} shot={shot} index={i} />
      ))}
    </div>
  );
}

/** The targets are shot through: the holes go right through them. Purely decorative. */
export function BulletHoles({ selectors, onDone, scope }: EffectProps) {
  const targets = useTargets(selectors, scope);
  useFinish(onDone, BULLETS_MS);
  return (
    <div className={layerClass('bh-layer', scope)} aria-hidden="true">
      <div className="bh-dim" />
      {targets.map((target, index) => (
        <Riddled key={index} target={target} seed={index * 31 + 3} />
      ))}
    </div>
  );
}
