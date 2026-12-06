import { useEffect, useState } from 'react';
import type { GameDto, NewsItemDto } from '../../contracts/api';
import { bridge } from '../../contracts/bridge';
import { FocusButton } from '../../shell/Focusable';
import { useSettings, useT } from '../../shell/settings';
import { AccountMenu } from './AccountMenu';
import './home.css';
import { artColors, homePlaytime, pickHomeGames, relativeDay } from './homeData';

// Home dashboard: the user's top games from the library. Parts without real data yet (achievements,
// activity, FPS gain) show an honest empty state instead of numbers.

const icons = {
  back: 'M15 5l-7 7 7 7',
  forward: 'M9 5l7 7-7 7',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
  bell: 'M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21a2 2 0 0 0 4 0',
  chevron: 'M6 9l6 6 6-6',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1',
  bolt: 'M13 2 4 14h7l-1 8 9-12h-7z',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H4v1a3 3 0 0 0 4 2.8M16 6h4v1a3 3 0 0 1-4 2.8M12 13v4M8 21h8M9 17h6',
  gamepad:
    'M6 8h12a4 4 0 0 1 4 4v1a3 3 0 0 1-5.4 1.8L15 13H9l-1.6 1.8A3 3 0 0 1 2 13v-1a4 4 0 0 1 4-4zM7 10v4M5 12h4M16 11h.01M18 13h.01',
  tools: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.5-2.5zM4 4l5 5M15 15l5 5',
  gauge: 'M4 17a8 8 0 1 1 16 0M12 17l4-5M7 17h.01M17 17h.01',
  book: 'M2 5c3-1 7-1 10 1 3-2 7-2 10-1v14c-3-1-7-1-10 1-3-2-7-2-10-1zM12 6v14',
  check: 'M5 12l5 5 9-10',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  disc: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
};

function Icon({ name, className }: { name: keyof typeof icons; className?: string }) {
  return (
    <svg className={className ? `icon ${className}` : 'icon'} aria-hidden="true" viewBox="0 0 24 24">
      <path d={icons[name]} />
    </svg>
  );
}

/** Circular meter; value in percent, null = no data yet (empty ring and a dash). */
function Ring({ value, label, size = 'small' }: { value: number | null; label: string; size?: 'small' | 'large' }) {
  return (
    <div className={`ring ring-${size}`} role="img" aria-label={`${label} ${value ?? '–'} %`}>
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <circle className="ring-track" cx="20" cy="20" r="17" />
        {value !== null && (
          <circle className="ring-value" cx="20" cy="20" r="17" pathLength="100" strokeDasharray={`${value} 100`} />
        )}
      </svg>
      <span>{size === 'large' ? (value === null ? '–' : `${value}%`) : label}</span>
    </div>
  );
}

/** Placeholder artwork for games without a picture: a neon skyline in the game's colours (--glow, --hi). */
function Skyline({ seed }: { seed: number }) {
  const buildings = Array.from({ length: 22 }, (_, i) => {
    const pseudo = Math.abs(Math.sin((i + 1) * (seed + 3) * 12.9898)) % 1;
    return { x: i * 28 - 10, w: 22 + pseudo * 16, h: 60 + pseudo * 170 };
  });
  return (
    <svg className="skyline" viewBox="0 0 600 260" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      {buildings.map((b, i) => (
        <g key={i}>
          <rect x={b.x} y={260 - b.h} width={b.w} height={b.h} fill="rgb(8 6 24 / 0.85)" />
          {Array.from({ length: Math.floor(b.h / 22) }, (_, row) => (
            <rect
              key={row}
              x={b.x + 5}
              y={270 - b.h + row * 22}
              width={b.w - 10}
              height="3"
              style={{ fill: row % 3 === 0 ? 'var(--hi)' : 'var(--glow)' }}
              opacity={0.25 + ((i + row) % 4) * 0.12}
            />
          ))}
        </g>
      ))}
    </svg>
  );
}

/** Real artwork as the background, else the neon placeholder painted in the game's colour. */
function Art({ url, seed }: { url: string | null; seed: number }) {
  return url ? <img className="home-art" src={url} alt="" /> : <Skyline seed={seed} />;
}

export function HomeScreen() {
  const t = useT();
  const { lang } = useSettings();
  const [games, setGames] = useState<GameDto[] | null>(null);
  const [error, setError] = useState(false);
  const [news, setNews] = useState<NewsItemDto[] | null>(null);
  const [launchFailed, setLaunchFailed] = useState(false);
  const [index, setIndex] = useState(0);
  // Which way the slideshow moved last, so the new slide comes in from the right side.
  const [direction, setDirection] = useState<'next' | 'prev'>('next');

  useEffect(() => {
    const load = () =>
      bridge.call('library.list').then(
        (list) => {
          setGames(pickHomeGames(list));
          setError(false);
        },
        () => setError(true),
      );
    void load();
    return bridge.on('library.changed', load);
  }, []);

  const game = games && games.length > 0 ? games[Math.min(index, games.length - 1)] : null;
  const show = (target: number) => {
    if (!games) return;
    const count = games.length;
    const next = (target + count) % count;
    if (next === index) return;
    setDirection(target > index ? 'next' : 'prev');
    setIndex(next);
  };

  // News for the selected game. The short wait keeps fast browsing from asking for every game passed.
  const gameId = game?.id;
  useEffect(() => {
    setNews(null);
    setLaunchFailed(false);
    if (gameId === undefined) return;
    let current = true;
    const timer = setTimeout(
      () =>
        bridge.call('intel.news', { gameId }).then(
          (items) => current && setNews(items),
          () => current && setNews([]), // offline or no news: the panel says so
        ),
      350,
    );
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [gameId]);

  // Living Interface: the shell glows in the colour of the selected game.
  const accent = game?.accentColor;
  useEffect(() => {
    if (accent) document.documentElement.style.setProperty('--accent', accent);
  }, [accent]);
  useEffect(
    () => () => {
      document.documentElement.style.removeProperty('--accent');
    },
    [],
  );

  // Not installed: only Steam lists such games, and launching opens Steam's install dialog.
  const canPlay = !!game && (game.installed || game.platform === 'steam');
  const launch = () => {
    if (!game || !canPlay) return;
    setLaunchFailed(false);
    bridge.call('library.launch', { gameId: game.id }).catch(() => setLaunchFailed(true));
  };

  const playtime = (g: GameDto) => {
    const [key, params] = homePlaytime(g.playtimeMinutes);
    return t(key, params);
  };

  const top = (
    <header className="home-top">
      <FocusButton className="home-search">
        <Icon name="search" />
        {t('home.search')}
      </FocusButton>
      <FocusButton className="icon-button" aria-label={t('home.notifications')}>
        <Icon name="bell" />
      </FocusButton>
      <AccountMenu />
    </header>
  );

  if (!game || !games) {
    return (
      <div className="home">
        {top}
        <div className="home-center">
          <p className="home-empty">{t(error ? 'home.loadFailed' : games ? 'home.noGames' : 'home.loading')}</p>
        </div>
      </div>
    );
  }

  const position = games.indexOf(game);
  const latest = news?.[0];

  return (
    <div className="home">
      {top}

      <aside className="home-games" aria-label={t('home.recentGames')}>
        {games.map((g, i) => (
          <FocusButton
            key={g.id}
            className="home-cover"
            style={artColors(g.accentColor)}
            aria-current={g.id === game.id ? 'true' : undefined}
            onClick={() => show(i)}
            onFocused={() => show(i)}
          >
            <Art url={g.heroUrl ?? g.coverUrl} seed={i} />
            <span>{g.title}</span>
          </FocusButton>
        ))}
      </aside>

      <div className="home-center">
        <div className="home-slider" aria-roledescription="carousel" aria-label={t('home.recentGames')}>
          <section
            key={game.id}
            className={`home-hero slide-${direction}`}
            style={artColors(game.accentColor)}
            aria-roledescription="slide"
            aria-labelledby="home-hero-title"
          >
            <Art url={game.heroUrl} seed={position + 7} />
            <div className="home-hero-body">
              <p className="home-hero-logo" aria-hidden="true">
                {game.logoUrl ? <img src={game.logoUrl} alt="" /> : game.title}
              </p>
              <h1 id="home-hero-title">{game.title}</h1>
              <p className="chips">
                <span className="chip-plain">
                  <Icon name="disc" />
                  {t(`library.platform.${game.platform}`)}
                </span>
                {game.genres.length > 0 && <span>{t(`library.genre.${game.genres[0]}`)}</span>}
              </p>
              <div className="home-hero-actions">
                <div className="split-button">
                  <FocusButton className="play" aria-disabled={canPlay ? undefined : 'true'} onClick={launch}>
                    <svg className="icon filled" aria-hidden="true" viewBox="0 0 24 24">
                      <path d="M7 4v16l13-8z" />
                    </svg>
                    {t('home.play')}
                  </FocusButton>
                  <FocusButton className="play play-more" aria-label={t('home.playOptions')}>
                    <Icon name="chevron" />
                  </FocusButton>
                </div>
                <FocusButton className="ghost">
                  <Icon name="gear" />
                  {t('home.settings')}
                </FocusButton>
                <FocusButton className="ghost">
                  <Icon name="bolt" />
                  {t('home.optimize')}
                </FocusButton>
              </div>
              {launchFailed && (
                <p className="home-empty" role="alert">
                  {t('home.launchFailed')}
                </p>
              )}
            </div>
            <dl className="home-hero-facts">
              <div>
                <dt>{t('home.played')}</dt>
                <dd>{playtime(game)}</dd>
              </div>
              <div>
                <dt>
                  <Icon name="trophy" />
                  <span className="visually-hidden">{t('home.achievements')}</span>
                </dt>
                <dd>–</dd>
              </div>
            </dl>
          </section>
          <FocusButton
            className="slide-arrow slide-arrow-prev"
            aria-label={t('home.prevGame')}
            onClick={() => show(position - 1)}
          >
            <Icon name="back" />
          </FocusButton>
          <FocusButton
            className="slide-arrow slide-arrow-next"
            aria-label={t('home.nextGame')}
            onClick={() => show(position + 1)}
          >
            <Icon name="forward" />
          </FocusButton>
          <div className="slide-dots">
            {games.map((g, i) => (
              <FocusButton
                key={g.id}
                aria-label={t('home.slide', {
                  n: i + 1,
                  total: games.length,
                  title: g.title,
                })}
                aria-current={i === position ? 'true' : undefined}
                onClick={() => show(i)}
              />
            ))}
          </div>
        </div>

        <div className="home-row">
          <section className="panel home-news" aria-labelledby="home-news-title">
            <header className="home-news-head">
              <h2 id="home-news-title">{t('home.whatsNew')}</h2>
            </header>
            {latest && (
              <p className="home-news-meta">
                <span className="badge">{t('home.announcement')}</span>
                <span>{relativeDay(latest.publishedAt, lang)}</span>
              </p>
            )}
            {news && news.length === 0 && <p className="home-empty">{t('home.noNews')}</p>}
            {news && news.length > 0 && (
              <ul>
                {news.slice(0, 4).map((item) => (
                  <li key={item.url}>{item.title}</li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel home-progress" aria-labelledby="home-progress-title">
            <h2 id="home-progress-title">{t('home.progress')}</h2>
            <div className="home-progress-grid">
              <Ring value={null} label={t('home.achievements')} size="large" />
              <div className="stat">
                <span>{t('home.achievements')}</span>
                <strong>
                  <Icon name="trophy" />
                  {t('home.noData')}
                </strong>
              </div>
              <div className="stat">
                <span>{t('home.played')}</span>
                <strong>
                  <Icon name="gamepad" />
                  {playtime(game)}
                </strong>
                <span>{t('home.lastPlayed')}</span>
                <strong>{game.lastPlayedAt ? relativeDay(game.lastPlayedAt, lang) : t('home.noData')}</strong>
              </div>
            </div>
            <p className="home-empty">{t('home.noActivity')}</p>
          </section>
        </div>

        <div className="home-row home-ai">
          <section className="panel ai-card">
            <Icon name="tools" className="ai-icon" />
            <div>
              <h2>{t('home.card.doctor.title')}</h2>
              <p>{t('home.card.doctor.short')}</p>
              <FocusButton className="outline">{t('home.diagnose')}</FocusButton>
            </div>
          </section>
          <section className="panel ai-card">
            <Icon name="gauge" className="ai-icon" />
            <div>
              <h2>{t('home.card.coach.title')}</h2>
              <p>{t('home.card.coach.short')}</p>
              <p>{t('home.noData')}</p>
            </div>
          </section>
          <section className="panel ai-card">
            <Icon name="book" className="ai-icon" />
            <div>
              <h2>{t('home.card.memory.title')}</h2>
              <p>{t('home.card.memory.short')}</p>
              <FocusButton className="outline">{t('home.summarize')}</FocusButton>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
