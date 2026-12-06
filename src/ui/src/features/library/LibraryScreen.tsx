import { setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { GameAboutDto, GameDto, Genre, NewsItemDto } from '../../contracts/api';
import { bridge } from '../../contracts/bridge';
import { ActionAnimation } from '../../shell/animations/ActionAnimation';
import { FocusButton } from '../../shell/Focusable';
import { useSettings, useT } from '../../shell/settings';
import { AddGameDialog } from './AddGameDialog';
import { BrandMark } from './BrandMark';
import { CategoryJump } from './CategoryJump';
import { GameDetail } from './GameDetail';
import { buildShelves } from './categories';
import './library.css';
import { playtimeLabel } from './playtime';
import { applyOrder, loadOrders, saveOrders, moveGame, swapGames, type ShelfOrders } from './shelfOrder';
import { ShelfRow } from './ShelfRow';

export function LibraryScreen() {
  const t = useT();
  const [games, setGames] = useState<GameDto[] | null>(null);
  const [error, setError] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [launchedId, setLaunchedId] = useState<number | null>(null);
  const [launchFailedId, setLaunchFailedId] = useState<number | null>(null);
  const [news, setNews] = useState<NewsItemDto[]>([]);
  const [about, setAbout] = useState<GameAboutDto | null>(null);
  // 'locking' = the animation chosen in Appearance plays on the card and the button; then the big detail opens.
  const [phase, setPhase] = useState<'none' | 'locking' | 'detail'>('none');
  const [addOpen, setAddOpen] = useState(false);
  const [showHidden, setShowHidden] = useState(false);
  const { lang } = useSettings();

  const load = () => bridge.call('library.list').then(setGames, () => setError(true));
  useEffect(() => {
    load();
    return bridge.on('library.changed', load);
  }, []);

  const [orders, setOrders] = useState<ShelfOrders>(loadOrders);
  // Hidden games stay in the host's list but never appear on the shelves or in the big panel.
  const visible = useMemo(() => games?.filter((g) => !g.hidden) ?? null, [games]);
  const hiddenGames = useMemo(() => games?.filter((g) => g.hidden) ?? [], [games]);
  const shelves = useMemo(
    () => (visible ? buildShelves(visible).map((s) => ({ ...s, games: applyOrder(s.games, orders[s.id]) })) : []),
    [visible, orders],
  );

  // Two cards traded places: remember the whole row's order, so later changes to the library keep it.
  const swapInShelf = (shelfId: string, shown: GameDto[], from: number, to: number) => {
    const next = { ...orders, [shelfId]: swapGames(shown.map((g) => g.id), from, to) };
    setOrders(next);
    saveOrders(next);
  };
  // A card was dropped between two others: it moves there and the rest shuffle along.
  const moveInShelf = (shelfId: string, shown: GameDto[], id: number, beforeId: number | null) => {
    const next = { ...orders, [shelfId]: moveGame(shown.map((g) => g.id), id, beforeId) };
    setOrders(next);
    saveOrders(next);
  };
  // The big panel starts on the first card of the first row (normally "ready to play"), in the order the user sees it.
  const featured = useMemo(() => shelves[0]?.games[0] ?? null, [shelves]);
  const game = visible?.find((g) => g.id === selectedId) ?? featured;

  // Games arrive after the screen mounts, so focus has to be placed once they exist.
  const hasGames = !!visible?.length;
  useEffect(() => {
    if (hasGames) setFocus('content');
  }, [hasGames]);

  // Living Interface: the whole shell takes the colour of the game's artwork in the big panel.
  // A game without artwork keeps the default look, matching its dark default card.
  useEffect(() => {
    const root = document.documentElement.style;
    if (!game) {
      root.removeProperty('--backdrop');
      root.removeProperty('--accent');
      return;
    }
    if (game.heroUrl) root.setProperty('--backdrop', `url("${game.heroUrl}")`);
    else root.removeProperty('--backdrop');
    root.removeProperty('--accent');
  }, [game]);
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
  const gameTitle = game?.title ?? '';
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

  // Release year and description: only asked for once the user opens the big detail, so browsing stays quiet.
  const detailOpen = phase !== 'none';
  useEffect(() => {
    setAbout(null);
    if (!detailOpen || gameId === undefined) return;
    let current = true;
    bridge.call('intel.about', { gameId, lang, title: gameTitle }).then(
      (result) => current && setAbout(result),
      () => {},
    );
    return () => {
      current = false;
    };
  }, [detailOpen, gameId, gameTitle, lang]);

  const locked = useCallback(() => setPhase('detail'), []);

  if (error) return <p className="library-note">{t('library.loadFailed')}</p>;
  if (!games) return <p className="library-note">{t('library.loading')}</p>;

  const update = (id: number, change: Partial<GameDto>) =>
    setGames((list) => list?.map((g) => (g.id === id ? { ...g, ...change } : g)) ?? null);

  // Not installed: only Steam lists such games, and launching opens Steam's install dialog.
  const canPlay = (target: GameDto) => target.installed || target.platform === 'steam';

  const launch = (target: GameDto) => {
    if (!canPlay(target)) return;
    setLaunchFailedId(null);
    setLaunchedId(target.id);
    bridge.call('library.launch', { gameId: target.id }).catch(() => {
      setLaunchedId(null);
      setLaunchFailedId(target.id);
    });
  };

  const gameAdded = async (added: GameDto) => {
    setAddOpen(false);
    await load();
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

  const setGenres = (target: GameDto, genres: Genre[]) => {
    update(target.id, { genres });
    bridge.call('library.setGenres', { gameId: target.id, genres }).catch(load);
  };

  const closeDetail = () => {
    setPhase('none');
    // Back to the shelves: put focus on the card the user was looking at.
    setTimeout(() => setFocus('content'), 0);
  };

  const remove = (target: GameDto) => {
    setSelectedId(null);
    setPhase('none');
    bridge.call('library.removeGame', { gameId: target.id }).then(load, load);
  };

  const setHidden = (target: GameDto, hidden: boolean) => {
    update(target.id, { hidden });
    bridge.call('library.setHidden', { gameId: target.id, hidden }).catch(load);
  };

  const hide = (target: GameDto) => {
    setSelectedId(null);
    setPhase('none');
    setHidden(target, true);
  };

  const continuing = !!game && game.id === featured?.id && game.lastPlayedAt !== null;

  const toolbar = (
    <div className="library-toolbar">
      {(hiddenGames.length > 0 || showHidden) && (
        <FocusButton className="chip" aria-pressed={showHidden} onClick={() => setShowHidden((v) => !v)}>
          {showHidden ? t('library.backToGames') : `${t('library.hidden.title')} (${hiddenGames.length})`}
        </FocusButton>
      )}
    </div>
  );
  const addButton = (
    <FocusButton className="chip primary add-game" onClick={() => setAddOpen(true)}>
      + {t('library.addGame')}
    </FocusButton>
  );
  const dialog = addOpen && <AddGameDialog onAdded={(added) => void gameAdded(added)} onClose={() => setAddOpen(false)} />;

  if (showHidden)
    return (
      <div className="library library-platforms">
        {toolbar}
        <section className="hidden-games" aria-label={t('library.hidden.title')}>
          <h2>{t('library.hidden.title')}</h2>
          <p className="dialog-hint">{hiddenGames.length ? t('library.hidden.hint') : t('library.hidden.empty')}</p>
          <ul>
            {hiddenGames.map((item) => (
              <li key={item.id}>
                <span>
                  {item.title} <small>{t(`library.platform.${item.platform}`)}</small>
                </span>
                <FocusButton className="chip" onClick={() => setHidden(item, false)}>
                  {t('library.hidden.show')}
                </FocusButton>
              </li>
            ))}
          </ul>
        </section>
        {dialog}
      </div>
    );

  if (!game)
    return (
      <div className="library">
        {toolbar}
        <div className="library-toolbar">{addButton}</div>
        <p className="library-note">{t('library.empty')}</p>
        {dialog}
      </div>
    );

  return (
    <div className="library">
      {dialog}
      {phase === 'locking' && (
        <ActionAnimation targets={[`[data-game-id="${game.id}"]`, '.spotlight-actions .show-more']} onDone={locked} />
      )}
      {phase === 'detail' && (
        <GameDetail
          game={game}
          news={news}
          about={about}
          canPlay={canPlay(game)}
          onPlay={() => launch(game)}
          onToggleFavorite={() => toggleFavorite(game)}
          onSetGenres={(genres) => setGenres(game, genres)}
          onPickCover={() => void pickCover(game)}
          onRemove={() => remove(game)}
          onHide={() => hide(game)}
          onOpenLink={(url) => void bridge.call('intel.openLink', { url })}
          onClose={closeDetail}
        />
      )}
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
              <FocusButton className="chip show-more" disabled={phase !== 'none'} onClick={() => setPhase('locking')}>
                {t('library.showMore')}
              </FocusButton>
              <FocusButton
                className="card-star"
                aria-pressed={game.favorite}
                aria-label={game.favorite ? t('library.unfavorite') : t('library.favorite')}
                onClick={() => toggleFavorite(game)}
              >
                {game.favorite ? '★' : '☆'}
              </FocusButton>
              <p className="hero-status" aria-live="polite">
                {launchFailedId === game.id
                  ? t('library.launchFailed', { title: game.title })
                  : launchedId === game.id
                    ? t('library.launching', { title: game.title })
                    : ''}
              </p>
            </div>
          </div>

        </div>
      </section>

      <CategoryJump
        leading={addButton}
        targets={shelves.map((s) => ({ id: s.id, label: s.translate ? t(s.label) : s.label, count: s.games.length }))}
      />

      {shelves.map((shelf) => (
        <section key={shelf.id} className="shelf" aria-labelledby={`shelf-${shelf.id}`}>
          <h2 id={`shelf-${shelf.id}`}>
            {shelf.translate ? t(shelf.label) : shelf.label}
            <span className="shelf-count">{shelf.games.length}</span>
          </h2>
          <ShelfRow
            games={shelf.games}
            onSwap={(from, to) => swapInShelf(shelf.id, shelf.games, from, to)}
            onMove={(id, beforeId) => moveInShelf(shelf.id, shelf.games, id, beforeId)}
            renderCard={(item) => (
              <>
                <FocusButton
                  className={item.coverUrl ? 'cover has-art' : 'cover'}
                  style={item.coverUrl ? { backgroundImage: `url("${item.coverUrl}")` } : undefined}
                  aria-label={item.title}
                  data-game-id={item.id}
                  aria-current={item.id === game.id ? 'true' : undefined}
                  aria-disabled={!item.installed}
                  onClick={() => setSelectedId(item.id)}
                  onFocused={() => setSelectedId(item.id)}
                  onFocus={(event) => event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })}
                >
                  {!item.coverUrl && <BrandMark className="cover-mark" />}
                  <span className="cover-title">{item.title}</span>
                </FocusButton>
                <FocusButton
                  className="card-star"
                  aria-pressed={item.favorite}
                  aria-label={`${item.favorite ? t('library.unfavorite') : t('library.favorite')}: ${item.title}`}
                  onClick={() => toggleFavorite(item)}
                >
                  {item.favorite ? '★' : '☆'}
                </FocusButton>
                <p className="card-title">{item.title}</p>
                <p className="card-meta">
                  {t(`library.platform.${item.platform}`)}
                  {item.playtimeMinutes ? ` · ${t(...playtimeLabel(item.playtimeMinutes))}` : ''}
                </p>
              </>
            )}
          />
        </section>
      ))}
    </div>
  );
}
