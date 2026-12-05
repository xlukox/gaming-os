import { setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { useEffect, useMemo, useState } from 'react';
import type { GameDto, NewsItemDto } from '../../contracts/api';
import { bridge } from '../../contracts/bridge';
import { FocusButton } from '../../shell/Focusable';
import { useSettings, useT } from '../../shell/settings';
import { BrandMark } from './BrandMark';
import { buildShelves, featuredGame, toggleCollection } from './categories';
import './library.css';
import { PlatformsPanel } from './PlatformsPanel';
import { playtimeLabel } from './playtime';

export function LibraryScreen() {
  const t = useT();
  const [games, setGames] = useState<GameDto[] | null>(null);
  const [error, setError] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [launchedId, setLaunchedId] = useState<number | null>(null);
  const [news, setNews] = useState<NewsItemDto[]>([]);
  const [infoOpen, setInfoOpen] = useState(false);
  const [showPlatforms, setShowPlatforms] = useState(false);
  const [newCollection, setNewCollection] = useState('');
  const { lang } = useSettings();

  const load = () => bridge.call('library.list').then(setGames, () => setError(true));
  useEffect(() => {
    load();
    return bridge.on('library.changed', load);
  }, []);

  const shelves = useMemo(() => (games ? buildShelves(games) : []), [games]);
  const featured = useMemo(() => (games ? featuredGame(games) : null), [games]);
  const game = games?.find((g) => g.id === selectedId) ?? featured;

  // Games arrive after the screen mounts, so focus has to be placed once they exist.
  const hasGames = !!games?.length;
  useEffect(() => {
    if (hasGames) setFocus('content');
  }, [hasGames]);

  // Living Interface: the whole shell takes the colour of the game's artwork in the big panel.
  // A game without artwork keeps the default look, matching its dark default card.
  useEffect(() => {
    const root = document.documentElement.style;
    if (!game || showPlatforms) {
      root.removeProperty('--backdrop');
      root.removeProperty('--accent');
      return;
    }
    if (game.heroUrl) root.setProperty('--backdrop', `url("${game.heroUrl}")`);
    else root.removeProperty('--backdrop');
    root.removeProperty('--accent');
  }, [game, showPlatforms]);
  // Leaving the library must not leave a game's colours on other screens.
  useEffect(
    () => () => {
      document.documentElement.style.removeProperty('--backdrop');
      document.documentElement.style.removeProperty('--accent');
    },
    [],
  );

  // News for the game in the big panel. The short wait keeps fast browsing from asking for every game passed.
  const gameId = game?.id;
  useEffect(() => {
    setNews([]);
    if (gameId === undefined) return;
    let current = true;
    const timer = setTimeout(
      () =>
        bridge.call('intel.news', { gameId }).then(
          (items) => current && setNews(items),
          () => {}, // no news is not worth an error message
        ),
      350,
    );
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [gameId]);

  if (error) return <p className="library-note">{t('library.loadFailed')}</p>;
  if (!games) return <p className="library-note">{t('library.loading')}</p>;

  const update = (id: number, change: Partial<GameDto>) =>
    setGames((list) => list?.map((g) => (g.id === id ? { ...g, ...change } : g)) ?? null);

  // Not installed: only Steam lists such games, and launching opens Steam's install dialog.
  const canPlay = (target: GameDto) => target.installed || target.platform === 'steam';

  const launch = (target: GameDto) => {
    if (!canPlay(target)) return;
    setLaunchedId(target.id);
    bridge.call('library.launch', { gameId: target.id }).catch(() => setLaunchedId(null));
  };

  const addGame = async () => {
    const added = await bridge.call('library.addGame').catch(() => null);
    if (!added) return;
    await load();
    setShowPlatforms(false);
    setSelectedId(added.id);
  };

  const pickCover = async (target: GameDto) => {
    const updated = await bridge.call('library.pickCover', { gameId: target.id }).catch(() => null);
    if (updated) update(target.id, updated);
  };

  const toggleFavorite = (target: GameDto) => {
    update(target.id, { favorite: !target.favorite });
    bridge.call('library.setFavorite', { gameId: target.id, favorite: !target.favorite }).catch(load);
  };

  const setCollections = (target: GameDto, collections: string[]) => {
    update(target.id, { collections });
    bridge.call('library.setCollections', { gameId: target.id, collections }).catch(load);
  };

  const remove = (target: GameDto) => {
    setSelectedId(null);
    setInfoOpen(false);
    bridge.call('library.removeGame', { gameId: target.id }).then(load, load);
  };

  const allCollections = [...new Set(games.flatMap((g) => g.collections))].sort((a, b) => a.localeCompare(b));
  const continuing = !!game && game.id === featured?.id && game.lastPlayedAt !== null;

  const toolbar = (
    <div className="library-toolbar">
      <FocusButton className="chip" aria-pressed={showPlatforms} onClick={() => setShowPlatforms((v) => !v)}>
        {showPlatforms ? t('library.backToGames') : t('library.platforms.title')}
      </FocusButton>
      <FocusButton className="chip primary" onClick={() => void addGame()}>
        + {t('library.addGame')}
      </FocusButton>
    </div>
  );

  if (showPlatforms)
    return (
      <div className="library library-platforms">
        {toolbar}
        <PlatformsPanel />
      </div>
    );

  if (!game)
    return (
      <div className="library">
        {toolbar}
        <p className="library-note">{t('library.empty')}</p>
      </div>
    );

  return (
    <div className="library">
      <section className="spotlight" aria-label={game.title}>
        {/* Keyed so the artwork and title fade in again for every game. */}
        <div
          key={game.id}
          className={game.heroUrl ? 'spotlight-art has-art' : 'spotlight-art'}
          style={game.heroUrl ? ({ '--hero': `url("${game.heroUrl}")` } as React.CSSProperties) : undefined}
          aria-hidden="true"
        >
          {!game.heroUrl && <BrandMark className="spotlight-mark" />}
        </div>
        {toolbar}
        <div key={`content-${game.id}`} className="spotlight-content">
          <div className="spotlight-main">
            <p className="spotlight-eyebrow">
              {continuing ? t('library.continuePlaying') : t(`library.platform.${game.platform}`)}
            </p>
            <h1>{game.logoUrl ? <img src={game.logoUrl} alt={game.title} /> : game.title}</h1>
            <div className="spotlight-actions">
              <FocusButton className="play" aria-disabled={!canPlay(game)} onClick={() => launch(game)}>
                <svg aria-hidden="true" viewBox="0 0 24 24">
                  <path d="M6 3l15 9-15 9z" />
                </svg>
                {game.installed ? t('library.play') : t('library.install')}
              </FocusButton>
              <FocusButton
                className="round"
                aria-label={t('library.info')}
                aria-expanded={infoOpen}
                onClick={() => setInfoOpen((v) => !v)}
              >
                i
              </FocusButton>
              <FocusButton
                className="round"
                aria-pressed={game.favorite}
                aria-label={game.favorite ? t('library.unfavorite') : t('library.favorite')}
                onClick={() => toggleFavorite(game)}
              >
                {game.favorite ? '★' : '☆'}
              </FocusButton>
              <p className="hero-status" aria-live="polite">
                {launchedId === game.id ? t('library.launching', { title: game.title }) : ''}
              </p>
            </div>
          </div>

          {infoOpen && (
            <aside className="spotlight-info" aria-label={t('library.info')}>
              <p className="hero-chips">
                <span>{t(`library.platform.${game.platform}`)}</span>
                <span>{game.installed ? t('library.installed') : t('library.notInstalled')}</span>
                <span>{t(...playtimeLabel(game.playtimeMinutes))}</span>
              </p>
              <h2>{t('library.collections')}</h2>
              <div className="collections-list">
                {allCollections.map((name) => (
                  <FocusButton
                    key={name}
                    className="chip"
                    aria-pressed={game.collections.includes(name)}
                    onClick={() => setCollections(game, toggleCollection(game.collections, name))}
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
                  setCollections(game, toggleCollection(game.collections, newCollection));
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
                  <h2>{t('library.whatsNew')}</h2>
                  <ul className="news-list">
                    {news.map((item) => (
                      <li key={item.url}>
                        <span>{item.title}</span>
                        <time dateTime={item.publishedAt}>
                          {new Date(item.publishedAt).toLocaleDateString(lang, { day: 'numeric', month: 'long' })}
                        </time>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <FocusButton className="chip" onClick={() => void pickCover(game)}>
                {t('library.changeCover')}
              </FocusButton>
              {game.platform === 'manual' && (
                <FocusButton className="chip" onClick={() => remove(game)}>
                  {t('library.remove')}
                </FocusButton>
              )}
            </aside>
          )}
        </div>
      </section>

      {shelves.map((shelf) => (
        <section key={shelf.id} className="shelf" aria-labelledby={`shelf-${shelf.id}`}>
          <h2 id={`shelf-${shelf.id}`}>
            {shelf.translate ? t(shelf.label) : shelf.label}
            <span className="shelf-count">{shelf.games.length}</span>
          </h2>
          <div className="shelf-row">
            {shelf.games.map((item) => (
              <div key={item.id} className="card">
                <FocusButton
                  className={item.coverUrl ? 'cover has-art' : 'cover'}
                  style={item.coverUrl ? { backgroundImage: `url("${item.coverUrl}")` } : undefined}
                  aria-label={item.title}
                  aria-current={item.id === game.id ? 'true' : undefined}
                  aria-disabled={!item.installed}
                  onClick={() => (item.id === game.id ? launch(item) : setSelectedId(item.id))}
                  onFocused={() => setSelectedId(item.id)}
                  onFocus={(event) => event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })}
                >
                  {!item.coverUrl && <BrandMark className="cover-mark" />}
                  {item.favorite && (
                    <span className="cover-star" aria-hidden="true">
                      ★
                    </span>
                  )}
                  <span className="cover-title">{item.title}</span>
                </FocusButton>
                <p className="card-title">{item.title}</p>
                <p className="card-meta">
                  {t(`library.platform.${item.platform}`)}
                  {item.playtimeMinutes ? ` · ${t(...playtimeLabel(item.playtimeMinutes))}` : ''}
                </p>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
