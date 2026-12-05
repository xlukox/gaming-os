import { useEffect, useState, type CSSProperties } from 'react';
import { FocusButton } from '../../shell/Focusable';
import { useSettings, useT } from '../../shell/settings';
import './home.css';
import { homeGames, homeProfile, homeSystem, type HomeGame } from './homeMock';

// UI draft of the Home dashboard. Buttons only look right for now: no action is wired up yet.

const icons = {
  back: 'M15 5l-7 7 7 7',
  forward: 'M9 5l7 7-7 7',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
  bell: 'M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21a2 2 0 0 0 4 0',
  chat: 'M4 5h16v11H9l-5 4z',
  chevron: 'M6 9l6 6 6-6',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1',
  bolt: 'M13 2 4 14h7l-1 8 9-12h-7z',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H4v1a3 3 0 0 0 4 2.8M16 6h4v1a3 3 0 0 1-4 2.8M12 13v4M8 21h8M9 17h6',
  gamepad: 'M6 8h12a4 4 0 0 1 4 4v1a3 3 0 0 1-5.4 1.8L15 13H9l-1.6 1.8A3 3 0 0 1 2 13v-1a4 4 0 0 1 4-4zM7 10v4M5 12h4M16 11h.01M18 13h.01',
  tools: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.5-2.5zM4 4l5 5M15 15l5 5',
  gauge: 'M4 17a8 8 0 1 1 16 0M12 17l4-5M7 17h.01M17 17h.01',
  book: 'M2 5c3-1 7-1 10 1 3-2 7-2 10-1v14c-3-1-7-1-10 1-3-2-7-2-10-1zM12 6v14',
  brain:
    'M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 3 3 3 3 0 0 0 3-3V7a3 3 0 0 0-3-3zM15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-3 3 3 3 0 0 1-3-3M8 10h1M15 10h1M8 14h1M15 14h1',
  rocket: 'M5 15c-1 2-1 4-1 5 1 0 3 0 5-1M9 15l-3-3c2-5 6-9 13-9 0 7-4 11-9 13zM15 8h.01',
  bars: 'M5 20v-6M10 20V10M15 20V6M20 20V3',
  sliders: 'M4 6h16M4 12h16M4 18h16M9 4v4M15 10v4M7 16v4',
  layers: 'M12 3l9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5',
  radar: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2z',
  replay: 'M3 4h18v12H3zM8 20h8M6 12l3-3 3 2 4-4',
  users: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20a6 6 0 0 1 12 0M16 11a3 3 0 1 0 0-6M17 14a5 5 0 0 1 4 6',
  brush: 'M14 4l6 6-8 8-6-6zM6 12l-3 7 7-3',
  mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  store: 'M4 9l2-5h12l2 5M4 9v11h16V9M4 9h16M9 14h6',
  wrapped: 'M4 20h16M6 16v-3M10 16v-6M14 16V8M18 16V5M19 2l.5 1 1 .5-1 .5-.5 1-.5-1-1-.5 1-.5z',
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

/** Circular meter; value in percent. */
function Ring({ value, label, size = 'small' }: { value: number; label: string; size?: 'small' | 'large' }) {
  return (
    <div className={`ring ring-${size}`} role="img" aria-label={`${label} ${value} %`}>
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <circle className="ring-track" cx="20" cy="20" r="17" />
        <circle className="ring-value" cx="20" cy="20" r="17" pathLength="100" strokeDasharray={`${value} 100`} />
      </svg>
      <span>{size === 'large' ? `${value}%` : label}</span>
    </div>
  );
}

/** Placeholder artwork: a neon skyline painted in the game's colours, until real artwork arrives. */
function Skyline({ palette, seed }: { palette: HomeGame['palette']; seed: number }) {
  const [, glow, accent] = palette;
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
              fill={row % 3 === 0 ? accent : glow}
              opacity={0.25 + ((i + row) % 4) * 0.12}
            />
          ))}
        </g>
      ))}
    </svg>
  );
}

const featureCards = [
  { id: 'doctor', icon: 'brain' },
  { id: 'intel', icon: 'rocket' },
  { id: 'life', icon: 'bars' },
  { id: 'coach', icon: 'sliders' },
  { id: 'backlog', icon: 'layers' },
  { id: 'memory', icon: 'book' },
] as const;

const moreFeatures = [
  { id: 'hunter', icon: 'trophy' },
  { id: 'replay', icon: 'replay' },
  { id: 'radar', icon: 'radar' },
  { id: 'social', icon: 'users' },
  { id: 'living', icon: 'brush' },
  { id: 'voice', icon: 'mic' },
  { id: 'market', icon: 'store' },
  { id: 'wrapped', icon: 'wrapped' },
] as const;

export function HomeScreen() {
  const t = useT();
  const { lang } = useSettings();
  const [game, setGame] = useState(homeGames[0]);
  const percent = Math.round((game.achievements.done / game.achievements.total) * 100);

  // Living Interface: the shell glows in the colour of the selected game.
  useEffect(() => {
    document.documentElement.style.setProperty('--accent', game.palette[1]);
  }, [game]);
  useEffect(
    () => () => {
      document.documentElement.style.removeProperty('--accent');
    },
    [],
  );

  const art = (g: HomeGame) =>
    ({ '--sky': g.palette[0], '--glow': g.palette[1], '--hi': g.palette[2] }) as CSSProperties;
  const sparkline = homeSystem.history.map((v, i) => `${i * 10},${30 - v * 26}`).join(' ');

  return (
    <div className="home">
      <header className="home-top">
        <div className="home-history">
          <FocusButton className="icon-button" aria-label={t('home.back')}>
            <Icon name="back" />
          </FocusButton>
          <FocusButton className="icon-button" aria-label={t('home.forward')}>
            <Icon name="forward" />
          </FocusButton>
        </div>
        <FocusButton className="home-search">
          <Icon name="search" />
          {t('home.search')}
        </FocusButton>
        <FocusButton className="icon-button" aria-label={t('home.notifications')}>
          <Icon name="bell" />
        </FocusButton>
        <FocusButton className="icon-button has-dot" aria-label={t('home.messages', { count: homeProfile.unread })}>
          <Icon name="chat" />
        </FocusButton>
        <FocusButton className="home-profile">
          <span className="avatar" aria-hidden="true">
            {homeProfile.name[0]}
          </span>
          <span>
            <strong>{homeProfile.name}</strong>
            <small>{t('home.level', { level: homeProfile.level })}</small>
          </span>
          <Icon name="chevron" />
        </FocusButton>
      </header>

      <aside className="home-games" aria-label={t('home.recentGames')}>
        {homeGames.map((g, i) => (
          <FocusButton
            key={g.id}
            className="home-cover"
            style={art(g)}
            aria-current={g.id === game.id ? 'true' : undefined}
            onClick={() => setGame(g)}
            onFocused={() => setGame(g)}
          >
            <Skyline palette={g.palette} seed={i} />
            <span>{g.title}</span>
          </FocusButton>
        ))}
        <section className="home-system" aria-labelledby="home-system-title">
          <h2 id="home-system-title">{t('home.system')}</h2>
          <div className="home-gauges">
            {homeSystem.gauges.map((gauge) => (
              <figure key={gauge.id}>
                <Ring value={gauge.value} label={gauge.label} />
                <figcaption>{gauge.value}%</figcaption>
              </figure>
            ))}
          </div>
          <svg className="sparkline" viewBox="0 0 140 32" preserveAspectRatio="none" aria-hidden="true">
            <polyline points={sparkline} />
          </svg>
        </section>
      </aside>

      <div className="home-center">
        <section key={game.id} className="home-hero" style={art(game)} aria-labelledby="home-hero-title">
          <Skyline palette={game.palette} seed={homeGames.indexOf(game) + 7} />
          <div className="home-hero-body">
            <p className="home-hero-logo" aria-hidden="true">
              {game.title}
            </p>
            <h1 id="home-hero-title">{game.title}</h1>
            <p className="chips">
              <span className="chip-plain">
                <Icon name="disc" />
                {game.platform}
              </span>
              {game.tags.map((tag) => (
                <span key={tag}>{tag}</span>
              ))}
            </p>
            <div className="home-hero-actions">
              <div className="split-button">
                <FocusButton className="play">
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
          </div>
          <dl className="home-hero-facts">
            <div>
              <dt>{t('home.played')}</dt>
              <dd>{t('home.hours', { hours: game.hours })}</dd>
            </div>
            <div>
              <dt>
                <Icon name="trophy" />
                <span className="visually-hidden">{t('home.achievements')}</span>
              </dt>
              <dd>
                {game.achievements.done} / {game.achievements.total} <small>({percent}%)</small>
              </dd>
            </div>
          </dl>
        </section>

        <div className="home-row">
          <section className="panel home-news" aria-labelledby="home-news-title">
            <h2 id="home-news-title">{t('home.whatsNew')}</h2>
            <p className="home-news-meta">
              <span className="badge">{t('home.update', { version: game.update.version })}</span>
              <span>{game.update.ago[lang]}</span>
            </p>
            <div className="home-news-body">
              <ul>
                {game.update.notes.map((note) => (
                  <li key={note.en}>{note[lang]}</li>
                ))}
              </ul>
              <div className="home-news-thumb" style={art(game)} aria-hidden="true">
                <Skyline palette={game.palette} seed={3} />
              </div>
            </div>
            <FocusButton className="link">
              {t('home.patchNotes')}
              <Icon name="arrow" />
            </FocusButton>
          </section>

          <section className="panel home-progress" aria-labelledby="home-progress-title">
            <h2 id="home-progress-title">{t('home.progress')}</h2>
            <div className="home-progress-grid">
              <Ring value={percent} label={t('home.achievements')} size="large" />
              <div className="stat">
                <span>{t('home.achievements')}</span>
                <strong>
                  <Icon name="trophy" />
                  {game.achievements.done} / {game.achievements.total}
                </strong>
              </div>
              <div className="stat">
                <span>{t('home.played')}</span>
                <strong>
                  <Icon name="gamepad" />
                  {t('home.hours', { hours: game.hours })}
                </strong>
                <span>{t('home.lastPlayed')}</span>
                <strong>{game.lastPlayed[lang]}</strong>
              </div>
            </div>
            <div className="bars" aria-hidden="true">
              {game.activity.map((v, i) => (
                <span key={i} style={{ height: `${Math.max(v, 0.06) * 100}%` }} />
              ))}
            </div>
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
              <span className="gain">
                {t('home.fpsGain', { gain: game.fpsGain })}
                <Icon name="check" />
              </span>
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

      <aside className="home-features" aria-label={t('home.features')}>
        {featureCards.map((card) => (
          <FocusButton key={card.id} className="feature-card">
            <Icon name={card.icon} className="feature-icon" />
            <span>
              <strong>{t(`home.card.${card.id}.title`)}</strong>
              <small>{t(`home.card.${card.id}.text`)}</small>
            </span>
          </FocusButton>
        ))}
      </aside>

      <section className="home-more" aria-labelledby="home-more-title">
        <h2 id="home-more-title">{t('home.more')}</h2>
        {moreFeatures.map((item) => (
          <FocusButton key={item.id} className="more-item">
            <Icon name={item.icon} />
            <strong>{t(`home.more.${item.id}`)}</strong>
            {t(`home.more.${item.id}.hint`) && <small>{t(`home.more.${item.id}.hint`)}</small>}
          </FocusButton>
        ))}
      </section>
    </div>
  );
}
