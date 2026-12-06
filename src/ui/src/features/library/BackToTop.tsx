import { useEffect, useRef, useState } from 'react';
import { FocusButton } from '../../shell/Focusable';
import { useT } from '../../shell/settings';

/** Small arrow in the top-right corner that appears once the library is scrolled down and jumps back to the category bar. */
export function BackToTop() {
  const t = useT();
  const anchor = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const scroller = anchor.current?.parentElement;
    if (!scroller) return;
    const check = () => setShown(scroller.scrollTop > 320);
    check();
    scroller.addEventListener('scroll', check, { passive: true });
    return () => scroller.removeEventListener('scroll', check);
  }, []);

  return (
    <div className="back-to-top-anchor" ref={anchor}>
      {shown && (
        <FocusButton
          className="back-to-top"
          aria-label={t('library.backToTop')}
          title={t('library.backToTop')}
          onClick={() => anchor.current?.parentElement?.scrollTo({ top: 0, behavior: 'smooth' })}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M12 6 L20 17 H4 Z" />
          </svg>
        </FocusButton>
      )}
    </div>
  );
}
