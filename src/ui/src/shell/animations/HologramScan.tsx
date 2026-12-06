import { layerClass, useFinish, useTargetBoxes, type Box, type EffectProps } from './targets';
import './hologram.css';

/** How long the scan lasts. Kept in step with hologram.css. */
export const HOLOGRAM_MS = 1000;

/** One target turned into a hologram: a projector beam from below, a dot grid, scanlines and a sweeping scan line. */
function Projection({ box }: { box: Box }) {
  return (
    <div className="fx-target holo-frame" style={box}>
      <span className="holo-beam" />
      <span className="holo-tint" />
      <span className="holo-dots" />
      <span className="holo-lines" />
      <span className="holo-sweep" />
      <span className="holo-outline" />
    </div>
  );
}

/** The targets are re-drawn as holograms in the theme colour, then `onDone` is called. Purely decorative. */
export function HologramScan({ selectors, onDone, scope }: EffectProps) {
  const boxes = useTargetBoxes(selectors, scope);
  useFinish(onDone, HOLOGRAM_MS);
  return (
    <div className={layerClass('holo-layer', scope)} aria-hidden="true">
      <div className="holo-dim" />
      {boxes.map((box, index) => (
        <Projection key={index} box={box} />
      ))}
    </div>
  );
}
