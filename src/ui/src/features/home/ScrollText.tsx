import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

type Props = { children: ReactNode; className?: string; resetKey?: string };

/**
 * Text that scrolls without a scrollbar. While more text is hidden below, the bottom fades out
 * with an ellipsis and a small arrow points down; at the end the arrow points up and jumps back.
 */
export function ScrollText({ children, className, resetKey }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState(false);
  const [atEnd, setAtEnd] = useState(false);

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setOverflow(el.scrollHeight - el.clientHeight > 2);
    setAtEnd(el.scrollTop + el.clientHeight >= el.scrollHeight - 2);
  }, []);

  useEffect(() => {
    measure();
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [measure, children]);

  // A different text starts at the top.
  useEffect(() => {
    ref.current?.scrollTo({ top: 0 });
  }, [resetKey]);

  const toggle = () => {
    const el = ref.current;
    if (!el) return;
    el.scrollTo({ top: atEnd ? 0 : el.scrollTop + el.clientHeight * 0.8, behavior: 'smooth' });
  };

  return (
    <div className={`scroll-text${overflow && !atEnd ? ' has-more' : ''}`}>
      <div ref={ref} className={`scroll-text-body ${className ?? ''}`} onScroll={measure} onLoadCapture={measure}>
        {children}
      </div>
      {overflow && (
        <button
          type="button"
          className="scroll-text-arrow"
          aria-label={atEnd ? 'Scroll up' : 'Scroll down'}
          onClick={toggle}
          tabIndex={-1}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={atEnd ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} />
          </svg>
        </button>
      )}
    </div>
  );
}
