import { FocusContext, useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { useEffect } from 'react';
import type { GameDto } from '../../contracts/api';
import { useButtonFx } from '../../shell/animations/useButtonFx';
import { FocusButton } from '../../shell/Focusable';
import { useT } from '../../shell/settings';
import { BrandMark } from './BrandMark';
import { playtimeLabel } from './playtime';

/**
 * Small preview that opens when a game is clicked: the cover, the title and the three things most people want next
 * (play, show more, favourite). "Show more" leads to the big detail pop-up. A click outside it, Escape or the X closes it.
 */
export function GamePreview({
  game,
  canPlay,
  status,
  showMoreDisabled,
  onPlay,
  onShowMore,
  onToggleFavorite,
  onClose,
}: {
  game: GameDto;
  canPlay: boolean;
  /** Short line under the buttons, e.g. "Launching…"; empty when there is nothing to say. */
  status: string;
  showMoreDisabled: boolean;
  onPlay: () => void;
  onShowMore: () => void;
  onToggleFavorite: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const { play, fx } = useButtonFx();

  // Focus stays inside the preview while it is open.
  const { ref, focusKey, focusSelf } = useFocusable({ focusKey: 'game-preview', isFocusBoundary: true, trackChildren: true });
  useEffect(() => focusSelf(), [focusSelf]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="preview-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      {fx}
      <FocusContext.Provider value={focusKey}>
        <div ref={ref} className="preview" role="dialog" aria-modal="true" aria-label={game.title}>
          <FocusButton className="detail-close" aria-label={t('library.detail.close')} onClick={onClose}>
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </FocusButton>
          <div
            className={game.coverUrl ? 'preview-cover has-art' : 'preview-cover'}
            style={game.coverUrl ? { backgroundImage: `url("${game.coverUrl}")` } : undefined}
            aria-hidden="true"
          >
            {!game.coverUrl && <BrandMark className="cover-mark" />}
          </div>
          <div className="preview-body">
            <h2>{game.title}</h2>
            <p className="preview-meta">
              {t(`library.platform.${game.platform}`)}
              {game.playtimeMinutes ? ` · ${t(...playtimeLabel(game.playtimeMinutes))}` : ''}
            </p>
            <div className="spotlight-actions preview-actions">
              <FocusButton
                className="play"
                aria-disabled={!canPlay}
                onClick={(event) => play(event.currentTarget, onPlay)}
              >
                <svg aria-hidden="true" viewBox="0 0 24 24">
                  <path d="M6 3l15 9-15 9z" />
                </svg>
                {game.installed ? t('library.play') : t('library.install')}
              </FocusButton>
              <FocusButton className="chip show-more" disabled={showMoreDisabled} onClick={onShowMore}>
                {t('library.showMore')}
              </FocusButton>
              <FocusButton
                className="card-star"
                aria-pressed={game.favorite}
                aria-label={game.favorite ? t('library.unfavorite') : t('library.favorite')}
                onClick={onToggleFavorite}
              >
                {game.favorite ? '★' : '☆'}
              </FocusButton>
            </div>
            <p className="hero-status" aria-live="polite">
              {status}
            </p>
          </div>
        </div>
      </FocusContext.Provider>
    </div>
  );
}
