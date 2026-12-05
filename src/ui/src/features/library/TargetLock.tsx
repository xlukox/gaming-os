import { useEffect, useLayoutEffect, useState } from 'react';

/** How long the theme-coloured brackets take to close in. Kept in step with `.lock-frame` in library.css. */
export const LOCK_MS = 800;

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

/** Screen position of the first visible element for each selector (a game can sit in several shelves; one frame is enough). */
function measure(selectors: string[]): Box[] {
  const boxes: Box[] = [];
  for (const selector of selectors) {
    for (const element of document.querySelectorAll(selector)) {
      const r = element.getBoundingClientRect();
      const visible = r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
      if (!visible) continue;
      boxes.push({ top: r.top, left: r.left, width: r.width, height: r.height });
      break;
    }
  }
  return boxes;
}

/**
 * A green targeting reticle that closes in on the given elements (the game's card and the info pop-up),
 * then calls `onLocked`. Purely decorative: it never takes clicks or focus.
 */
export function TargetLock({ selectors, onLocked }: { selectors: string[]; onLocked: () => void }) {
  const [boxes, setBoxes] = useState<Box[]>([]);

  // The card may sit half outside its row: bring it fully into view before measuring.
  useLayoutEffect(() => {
    document.querySelector(selectors[0] ?? '')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    setBoxes(measure(selectors));
    // Measured once, when the lock-on starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = setTimeout(onLocked, reduced ? 120 : LOCK_MS);
    return () => clearTimeout(timer);
  }, [onLocked]);

  return (
    <div className="lock-layer" aria-hidden="true">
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
