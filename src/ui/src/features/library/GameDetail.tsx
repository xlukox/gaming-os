import { FocusContext, useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { useEffect, useState } from 'react';
import type { GameDto, Genre, NewsItemDto } from '../../contracts/api';
import { FocusButton } from '../../shell/Focusable';
import { useSettings, useT } from '../../shell/settings';
import { BrandMark } from './BrandMark';
import { toggleCollection } from './categories';
import { GenrePicker } from './GenrePicker';
import { playtimeLabel } from './playtime';

/**
 * Big pop-up with everything known about one game. A click outside it, Escape or the close button
 * returns to the shelves.
 */
export function GameDetail({
  game,
  news,
  allCollections,
  onSetGenre,
  onSetCollections,
  canPlay,
  onPlay,
  onToggleFavorite,
  onPickCover,
  onRemove,
  onClose,
}: {
  game: GameDto;
  news: NewsItemDto[];
  allCollections: string[];
  onSetGenre: (genre: Genre | null) => void;
  onSetCollections: (collections: string[]) => void;
  canPlay: boolean;
  onPlay: () => void;
  onToggleFavorite: () => void;
  onPickCover: () => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const { lang } = useSettings();
  const [newCollection, setNewCollection] = useState('');

  // Focus stays inside the pop-up while it is open.
  const { ref, focusKey, focusSelf } = useFocusable({ focusKey: 'game-detail', isFocusBoundary: true, trackChildren: true });
  useEffect(() => focusSelf(), [focusSelf]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const date = (iso: string) => new Date(iso).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' });
  const facts: [label: string, value: string][] = [
    [t('library.detail.platform'), t(`library.platform.${game.platform}`)],
    [t('library.detail.status'), game.installed ? t('library.installed') : t('library.notInstalled')],
    [t('library.detail.playtime'), t(...playtimeLabel(game.playtimeMinutes))],
    [t('library.detail.lastPlayed'), game.lastPlayedAt ? date(game.lastPlayedAt) : t('library.detail.never')],
    [t('library.genre'), game.genre ? t(`library.genre.${game.genre}`) : t('library.detail.unknown')],
    [t('library.collections'), game.collections.length ? game.collections.join(', ') : t('library.detail.none')],
  ];

  return (
    <div className="detail-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <FocusContext.Provider value={focusKey}>
        <div ref={ref} className="detail" role="dialog" aria-modal="true" aria-label={game.title}>
          <div
            className={game.heroUrl ? 'detail-art has-art' : 'detail-art'}
            style={game.heroUrl ? { backgroundImage: `url("${game.heroUrl}")` } : undefined}
          >
            {!game.heroUrl && <BrandMark className="detail-mark" />}
          </div>

          <div className="detail-body">
            <div
              className={game.coverUrl ? 'detail-cover has-art' : 'detail-cover'}
              style={game.coverUrl ? { backgroundImage: `url("${game.coverUrl}")` } : undefined}
              aria-hidden="true"
            >
              {!game.coverUrl && <BrandMark className="cover-mark" />}
            </div>

            <div className="detail-main">
              <h2>{game.logoUrl ? <img src={game.logoUrl} alt={game.title} /> : game.title}</h2>
              <div className="spotlight-actions">
                <FocusButton className="play" aria-disabled={!canPlay} onClick={onPlay}>
                  <svg aria-hidden="true" viewBox="0 0 24 24">
                    <path d="M6 3l15 9-15 9z" />
                  </svg>
                  {game.installed ? t('library.play') : t('library.install')}
                </FocusButton>
                <FocusButton
                  className="round"
                  aria-pressed={game.favorite}
                  aria-label={game.favorite ? t('library.unfavorite') : t('library.favorite')}
                  onClick={onToggleFavorite}
                >
                  {game.favorite ? '★' : '☆'}
                </FocusButton>
              </div>

              <dl className="detail-facts">
                {facts.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>

              <h3>{t('library.genre')}</h3>
              <GenrePicker value={game.genre ?? null} onChange={onSetGenre} />

              <h3>{t('library.collections')}</h3>
              <div className="collections-list">
                {allCollections.map((name) => (
                  <FocusButton
                    key={name}
                    className="chip"
                    aria-pressed={game.collections.includes(name)}
                    onClick={() => onSetCollections(toggleCollection(game.collections, name))}
                  >
                    {name}
                  </FocusButton>
                ))}
              </div>
              <form
                className="collections-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!newCollection.trim()) return;
                  onSetCollections(toggleCollection(game.collections, newCollection));
                  setNewCollection('');
                }}
              >
                <input
                  value={newCollection}
                  maxLength={40}
                  onChange={(event) => setNewCollection(event.target.value)}
                  placeholder={t('library.newCollection')}
                  aria-label={t('library.newCollection')}
                />
                <button type="submit" className="chip">
                  {t('library.addCollection')}
                </button>
              </form>

              {news.length > 0 && (
                <>
                  <h3>{t('library.whatsNew')}</h3>
                  <ul className="news-list">
                    {news.map((item) => (
                      <li key={item.url}>
                        <span>{item.title}</span>
                        <time dateTime={item.publishedAt}>{date(item.publishedAt)}</time>
                      </li>
                    ))}
                  </ul>
                </>
              )}

              <div className="detail-actions">
                <FocusButton className="chip" onClick={onPickCover}>
                  {t('library.changeCover')}
                </FocusButton>
                {game.platform === 'manual' && (
                  <FocusButton className="chip" onClick={onRemove}>
                    {t('library.remove')}
                  </FocusButton>
                )}
                <FocusButton className="chip primary" onClick={onClose}>
                  {t('library.detail.close')}
                </FocusButton>
              </div>
            </div>
          </div>
        </div>
      </FocusContext.Provider>
    </div>
  );
}
