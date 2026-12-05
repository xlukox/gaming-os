import { useEffect, useLayoutEffect, useState } from 'react';

/** How long the green brackets take to close in. Kept in step with `.lock-frame` in library.css. */
export const LOCK_MS = 750;

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

/** Screen position of every element matching the selectors that is at least partly visible. */
function measure(selectors: string[]): Box[] {
  const boxes: Box[] = [];
  for (const selector of selectors) {
    document.querySelectorAll(selector).forEach((element) => {
      const r = element.getBoundingClientRect();
      const visible = r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
      if (visible) boxes.push({ top: r.top, left: r.left, width: r.width, height: r.height });
    });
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
    document.querySelectorAll(selectors[0] ?? '').forEach((element) => element.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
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
      {boxes.map((box, index) => (
        <div key={index} className="lock-frame" style={box}>
          <span className="lock-corner tl" />
          <span className="lock-corner tr" />
          <span className="lock-corner bl" />
          <span className="lock-corner br" />
          <span className="lock-scan" />
        </div>
      ))}
    </div>
  );
}
