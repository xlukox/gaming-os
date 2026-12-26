import { FocusContext, useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { useEffect } from 'react';
import type { NewsItemDto } from '../../contracts/api';
import { FocusButton } from '../../shell/Focusable';
import { useSettings, useT } from '../../shell/settings';

/**
 * Small window with the short description of one news item. The arrows go to the neighbouring items;
 * a click outside it or Escape closes it.
 */
export function NewsPeek({
  items,
  index,
  onChange,
  onOpenSource,
  onClose,
}: {
  items: NewsItemDto[];
  index: number;
  onChange: (index: number) => void;
  onOpenSource: (url: string) => void;
  onClose: () => void;
}) {
  const t = useT();
  const { lang } = useSettings();
  const item = items[index];

  const { ref, focusKey, focusSelf } = useFocusable({ focusKey: 'news-peek', isFocusBoundary: true });
  useEffect(() => focusSelf(), [focusSelf]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopImmediatePropagation(); // the detail window behind must stay open
      onClose();
    };
    // Capture phase: runs before the detail window's own Escape handler.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  if (!item) return null;
  const date = new Date(item.publishedAt).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <div className="news-peek-scrim" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <FocusContext.Provider value={focusKey}>
        <div ref={ref} className="news-peek" role="dialog" aria-modal="true" aria-label={item.title}>
          <time dateTime={item.publishedAt}>{date}</time>
          <h4>{item.title}</h4>
          {item.summary ? (
            <p>{item.summary}</p>
          ) : (
            <p className="detail-info-empty">{t('library.detail.newsNoSummary')}</p>
          )}
          <div className="news-peek-actions">
            <FocusButton
              className="chip"
              aria-label={t('library.detail.newsPrev')}
              aria-disabled={index === 0}
              onClick={() => index > 0 && onChange(index - 1)}
            >
              ‹
            </FocusButton>
            <span className="news-peek-count">
              {index + 1} / {items.length}
            </span>
            <FocusButton
              className="chip"
              aria-label={t('library.detail.newsNext')}
              aria-disabled={index === items.length - 1}
              onClick={() => index < items.length - 1 && onChange(index + 1)}
            >
              ›
            </FocusButton>
            <FocusButton className="chip news-peek-source" onClick={() => onOpenSource(item.url)}>
              {t('library.detail.newsOpen')}
            </FocusButton>
          </div>
        </div>
      </FocusContext.Provider>
    </div>
  );
}
