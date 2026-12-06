import { useState, type CSSProperties } from 'react';
import { isJackpot, reelStrip, spinOutcome } from './slotReels';
import { isCard, windowSize } from './slotWindow';
import { layerClass, useFinish, useTargetBoxes, type Box, type EffectProps } from './targets';
import './slots.css';

/** How long the spin lasts. Kept in step with slots.css. */
export const SLOTS_MS = 1700;

const REELS = 3;
/** Border of the reel window, in px. Kept in step with slots.css. */
const WINDOW_BORDER = 2;
/** Three reels that stop one after another, each on its own symbol. */
function Window({ box, strips }: { box: Box; strips: string[][] }) {
  const size = windowSize(box);
  const cell = size.height - WINDOW_BORDER * 2;
  const reelWidth = (size.width - WINDOW_BORDER * 2) / REELS;
  const style = {
    width: size.width,
    height: size.height,
    '--cell': `${cell}px`,
    // The symbol fits both the height and the width of one reel.
    '--glyph': `${Math.min(cell * 0.62, reelWidth * 0.7)}px`,
  } as CSSProperties;
  return (
    <div className="slot-window" style={style}>
      {strips.map((strip, reel) => (
        <div key={reel} className="slot-reel" style={{ '--stop': `${0.7 + reel * 0.28}s` } as CSSProperties}>
          <div className="slot-strip">
            {strip.map((symbol, i) => (
              <span key={i} className={symbol === '7' ? 'slot-symbol seven' : 'slot-symbol'}>
                {symbol}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** A whole machine in a card (cabinet, bulbs, lever), or just the reels in a button. */
function Machine({ box }: { box: Box }) {
  const card = isCard(box);
  // Drawn once per play, so a re-render never changes where the reels stop.
  const [spin] = useState(() => {
    const stops = spinOutcome(Math.random, REELS);
    return { strips: stops.map((stop) => reelStrip(stop)), won: isJackpot(stops) };
  });
  const classes = ['fx-target', 'slot-frame', card ? 'card' : '', spin.won ? 'won' : ''].filter(Boolean).join(' ');
  return (
    <div className={classes} style={box}>
      {card && <span className="slot-bulbs top" />}
      <Window box={box} strips={spin.strips} />
      {card && (
        <>
          <span className="slot-bulbs bottom" />
          <span className="slot-lever">
            <span className="slot-lever-ball" />
          </span>
        </>
      )}
    </div>
  );
}

/** A slot machine plays inside the targets; only now and then all three reels match (jackpot, gold flash). Then `onDone` is called. Purely decorative. */
export function SlotMachine({ selectors, onDone, scope }: EffectProps) {
  const boxes = useTargetBoxes(selectors, scope);
  useFinish(onDone, SLOTS_MS);
  return (
    <div className={layerClass('slot-layer', scope)} aria-hidden="true">
      {boxes.map((box, index) => (
        <Machine key={index} box={box} />
      ))}
    </div>
  );
}
