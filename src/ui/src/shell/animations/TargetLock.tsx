import { layerClass, useFinish, useTargetBoxes, type EffectProps } from './targets';
import './targetLock.css';

/** How long the theme-coloured brackets take to close in. Kept in step with `.lock-frame` in targetLock.css. */
export const LOCK_MS = 800;

/**
 * A targeting reticle in the theme's lock colour that closes in on the given elements, then calls `onDone`.
 * Purely decorative: it never takes clicks or focus.
 */
export function TargetLock({ selectors, onDone, scope }: EffectProps) {
  const boxes = useTargetBoxes(selectors, scope);
  useFinish(onDone, LOCK_MS);

  return (
    <div className={layerClass('lock-layer', scope)} aria-hidden="true">
      <div className="lock-dim" />
      <div className="lock-flash" />
      {boxes.map((box, index) => (
        <div key={index}>
          {/* Crosshair lines sweeping through the centre of the target across the whole screen. */}
          <span className="lock-line h" style={{ top: box.top + box.height / 2 }} />
          <span className="lock-line v" style={{ left: box.left + box.width / 2 }} />
          <div className="lock-frame" style={box}>
            <span className="lock-fill" />
            <span className="lock-ring" />
            <span className="lock-ring late" />
            <span className="lock-corner tl" />
            <span className="lock-corner tr" />
            <span className="lock-corner bl" />
            <span className="lock-corner br" />
            <span className="lock-scan" />
          </div>
        </div>
      ))}
    </div>
  );
}
