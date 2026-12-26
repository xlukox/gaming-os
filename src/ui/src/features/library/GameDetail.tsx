import { FocusContext, useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { useEffect, useState } from 'react';
import type { GameAboutDto, GameDto, Genre, NewsItemDto } from '../../contracts/api';
import { useButtonFx } from '../../shell/animations/useButtonFx';
import { FocusButton } from '../../shell/Focusable';
import { useSettings, useT } from '../../shell/settings';
import { BrandMark } from './BrandMark';
import { MAX_GENRES } from './categories';
import { NewsPeek } from './NewsPeek';
import { GenrePicker } from './GenrePicker';
import { playtimeLabel } from './playtime';

/** The address' host name only, e.g. store.steampowered.com, so the user sees where they are going. */
function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

/**
 * Big pop-up with everything known about one game. A click outside it, Escape or the X in the corner
 * returns to the shelves.
 */
export function GameDetail({
  game,
  news,
  about,
  canPlay,
  onPlay,
  onToggleFavorite,
  onSetGenres,
  onPickCover,
  onRemove,
  onHide,
  onOpenLink,
  onClose,
}: {
  game: GameDto;
  news: NewsItemDto[];
  about: GameAboutDto | null;
  canPlay: boolean;
  onPlay: () => void;
  onToggleFavorite: () => void;
  onSetGenres: (genres: Genre[]) => void;
  onPickCover: () => void;
  onRemove: () => void;
  onHide: () => void;
  onOpenLink: (url: string) => void;
  onClose: () => void;
}) {
  const t = useT();
  const { play, fx } = useButtonFx();
  const { lang } = useSettings();
  const [picking, setPicking] = useState(false); // the list of the other categories is open
  // A Steam page the user has been asked about: it opens in the browser only after "Open".
  const [leaving, setLeaving] = useState<string | null>(null);
  // The news item whose short description is open (index into news), or null.
  const [peek, setPeek] = useState<number | null>(null);

  // Focus stays inside the pop-up while it is open.
  const { ref, focusKey, focusSelf } = useFocusable({
    focusKey: 'game-detail',
    isFocusBoundary: true,
    trackChildren: true,
  });
  useEffect(() => focusSelf(), [focusSelf]);
  useEffect(() => {
    // Escape first closes the question about leaving; a second press closes the pop-up.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (leaving) setLeaving(null);
      else if (peek === null) onClose(); // an open news window closes itself first
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, leaving, peek]);

  const date = (iso: string) =>
    new Date(iso).toLocaleDateString(lang, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  const facts: [label: string, value: string][] = [
    [t('library.detail.platform'), t(`library.platform.${game.platform}`)],
    [t('library.detail.status'), game.installed ? t('library.installed') : t('library.notInstalled')],
    [t('library.detail.playtime'), t(...playtimeLabel(game.playtimeMinutes))],
    [t('library.detail.lastPlayed'), game.lastPlayedAt ? date(game.lastPlayedAt) : t('library.detail.never')],
  ];
  // The categories (at most MAX_GENRES) the shelves file the game under, then the user's own collections.
  const genres = game.genres.slice(0, MAX_GENRES);

  return (
    <div className="detail-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <FocusContext.Provider value={focusKey}>
        <div ref={ref} className="detail" role="dialog" aria-modal="true" aria-label={game.title}>
          <FocusButton className="detail-close" aria-label={t('library.detail.close')} onClick={onClose}>
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </FocusButton>

          <div
            className={game.heroUrl ? 'detail-art has-art' : 'detail-art'}
            style={game.heroUrl ? { backgroundImage: `url("${game.heroUrl}")` } : undefined}
          >
            {!game.heroUrl && <BrandMark className="detail-mark" />}
            {game.platform === 'manual' && (
              <FocusButton className="chip detail-change-art" onClick={onPickCover}>
                {t('library.changeCover')}
              </FocusButton>
            )}
          </div>

          <div className="detail-main">
            <h2>{game.logoUrl ? <img src={game.logoUrl} alt={game.title} /> : game.title}</h2>
            {about?.releaseYear && (
              <p className="detail-year" aria-label={t('library.detail.released')}>
                {about.releaseYear}
              </p>
            )}
            <div className="spotlight-actions">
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
              <FocusButton
                className="card-star"
                aria-pressed={game.favorite}
                aria-label={game.favorite ? t('library.unfavorite') : t('library.favorite')}
                onClick={onToggleFavorite}
              >
                {game.favorite ? '★' : '☆'}
              </FocusButton>
              <FocusButton
                className="round danger-icon"
                aria-label={t('library.hide')}
                title={t('library.hide')}
                onClick={onHide}
              >
                <svg aria-hidden="true" viewBox="0 0 24 24">
                  <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
                  <circle cx="12" cy="12" r="3" />
                  <path d="M4 4l16 16" />
                </svg>
              </FocusButton>
              {game.platform === 'manual' && (
                <FocusButton
                  className="round danger-icon"
                  aria-label={t('library.remove')}
                  title={t('library.remove')}
                  onClick={onRemove}
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24">
                    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
                  </svg>
                </FocusButton>
              )}
            </div>

            <ul className="detail-tags" aria-label={t('library.detail.categories')}>
              {genres.map((genre) => {
                const name = t(`library.genre.${genre}`);
                return (
                  <li key={genre} title={name}>
                    {name}
                  </li>
                );
              })}
              <li className="detail-tag-add">
                <FocusButton
                  className="detail-tag-add-button"
                  aria-label={t('library.detail.addCategory')}
                  title={t('library.detail.addCategory')}
                  aria-expanded={picking}
                  onClick={() => setPicking((open) => !open)}
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </FocusButton>
              </li>
              {game.collections.map((name) => (
                <li key={`collection:${name}`} title={name}>
                  {name}
                </li>
              ))}
            </ul>
            {picking && (
              <div className="detail-genre-picker">
                <p>{t('library.detail.categoriesHint')}</p>
                <GenrePicker value={genres} onChange={onSetGenres} />
              </div>
            )}

            <dl className="detail-facts">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>

            {game.platform === 'steam' && (
              <>
                <h3>{t('library.detail.news')}</h3>
                <div className="detail-info">
                  {news.length > 0 ? (
                    <ul className="news-list">
                      {news.map((item, index) => (
                        <li key={item.url}>
                          <FocusButton onClick={() => setPeek(index)}>
                            <span>{item.title}</span>
                            <time dateTime={item.publishedAt}>{date(item.publishedAt)}</time>
                          </FocusButton>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="detail-info-empty">{t('library.detail.noNews')}</p>
                  )}
                  {about?.newsUrl && (
                    <FocusButton
                      className="chip"
                      onClick={(event) => play(event.currentTarget, () => setLeaving(about.newsUrl))}
                    >
                      {t('library.detail.allNews')}
                    </FocusButton>
                  )}
                </div>
              </>
            )}

            <h3>{t('library.detail.info')}</h3>
            <div className="detail-info detail-about">
              {about?.description ? (
                about.description.split('\n').map((paragraph, index) => <p key={index}>{paragraph}</p>)
              ) : (
                <p className="detail-info-empty">{t('library.detail.noInfo')}</p>
              )}
              {about?.storeUrl && (
                <div className="detail-source">
                  <span>{t('library.detail.source')}</span>
                  <FocusButton
                    className="chip"
                    onClick={(event) => play(event.currentTarget, () => setLeaving(about.storeUrl))}
                  >
                    {t('library.detail.moreOnSteam')}
                  </FocusButton>
                </div>
              )}
            </div>

          </div>
        </div>
        {peek !== null && (
          <NewsPeek
            items={news}
            index={peek}
            onChange={setPeek}
            onOpenSource={(url) => {
              setPeek(null);
              setLeaving(url);
            }}
            onClose={() => setPeek(null)}
          />
        )}
        {leaving && (
          <div
            className="detail-leave-scrim"
            onMouseDown={(event) => event.target === event.currentTarget && setLeaving(null)}
          >
            <div className="detail-leave" role="alertdialog" aria-label={t('library.detail.leaveTitle')}>
              <p>
                <strong>{t('library.detail.leaveTitle')}</strong>{' '}
                {t('library.detail.leaveText', { site: hostOf(leaving) })}
              </p>
              <div className="detail-leave-actions">
                <FocusButton
                  className="chip primary"
                  onClick={() => {
                    onOpenLink(leaving);
                    setLeaving(null);
                  }}
                >
                  {t('library.detail.leaveOpen')}
                </FocusButton>
                <FocusButton className="chip" onClick={() => setLeaving(null)}>
                  {t('library.detail.leaveCancel')}
                </FocusButton>
              </div>
            </div>
          </div>
        )}
      </FocusContext.Provider>
      {fx}
    </div>
  );
}
