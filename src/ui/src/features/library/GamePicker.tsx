import { FocusContext, useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { GameDto } from '../../contracts/api';
import { useButtonFx } from '../../shell/animations/useButtonFx';
import { FocusButton } from '../../shell/Focusable';
import { useT } from '../../shell/settings';
import { BrandMark } from './BrandMark';
import { buildReel, isMostPlayed, pickWinner, slotAt, spinProgress, SPIN_MS, WINNER_SLOT } from './pickerReel';
import { isMuted, playJackpot, playStart, playTick, playWin, primeSound, setMuted } from './pickerSound';
import { playtimeLabel } from './playtime';

/** Slot the strip starts on, so a few covers are already visible to the left of the marker. */
const START_SLOT = 4;
/** Clicks closer together than this merge into one, so the fast start sounds like a rattle, not a buzz. */
const MIN_TICK_GAP_MS = 32;
/** Pause between the strip stopping and the result window appearing, while the winner glows. */
const REVEAL_MS = 950;
/** Same pause when the winner is the most played game: the jackpot gets time to rain down first. */
const JACKPOT_REVEAL_MS = 2200;
/** Gold coins raining down on a jackpot. */
const COIN_COUNT = 48;

type Phase = 'spinning' | 'landed' | 'won';

interface Spin {
  key: number;
  reel: GameDto[];
  winner: GameDto;
  /** Where in the winning cover the marker stops, as a fraction of the cover's width from its centre. */
  landing: number;
  /** The winner is the most played game: it gets the jackpot treatment. */
  jackpot: boolean;
  /** Falling coins of the jackpot (empty otherwise). */
  coins: Coin[];
}

interface Coin {
  left: number;
  delay: number;
  duration: number;
  size: number;
  drift: number;
  spin: number;
}

function makeCoins(): Coin[] {
  return Array.from({ length: COIN_COUNT }, () => ({
    left: Math.random() * 100,
    delay: Math.random() * 1.6,
    duration: 1.8 + Math.random() * 1.6,
    size: 0.9 + Math.random() * 1.1,
    drift: (Math.random() - 0.5) * 8,
    spin: 1 + Math.floor(Math.random() * 3),
  }));
}

function newSpin(games: GameDto[], key: number): Spin {
  const winner = games[pickWinner(games.length)];
  const jackpot = isMostPlayed(winner, games);
  return {
    key,
    reel: buildReel(games, winner),
    winner,
    landing: (Math.random() - 0.5) * 0.7,
    jackpot,
    coins: jackpot ? makeCoins() : [],
  };
}

/**
 * "Pick a game for me": a strip of every game in the library races past a marker, slows down
 * and stops on one game at random. The result window offers to play it or spin again; a click outside only closes it.
 */
export function GamePicker({
  games,
  canPlay,
  onPlay,
  onClose,
}: {
  games: GameDto[];
  canPlay: (game: GameDto) => boolean;
  onPlay: (game: GameDto) => void;
  onClose: () => void;
}) {
  const t = useT();
  const [spin, setSpin] = useState<Spin>(() => newSpin(games, 0));
  const [phase, setPhase] = useState<Phase>('spinning');
  const [muted, setMutedState] = useState(isMuted);
  const windowRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);

  const { ref, focusKey, focusSelf } = useFocusable({
    focusKey: 'game-picker',
    isFocusBoundary: true,
    trackChildren: true,
  });
  useEffect(() => focusSelf(), [focusSelf]);

  const again = useCallback(() => {
    setPhase('spinning');
    setSpin((previous) => newSpin(games, previous.key + 1));
  }, [games]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // The roll itself: the strip is moved straight on the page every frame, which keeps it smooth.
  useLayoutEffect(() => {
    const view = windowRef.current;
    const strip = stripRef.current;
    if (!view || !strip || strip.children.length < 2) return;
    const cards = Array.from(strip.children) as HTMLElement[];
    const pitch = cards[1].offsetLeft - cards[0].offsetLeft;
    const cardWidth = cards[0].offsetWidth;
    const centre = view.clientWidth / 2;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const duration = reduced ? 1200 : SPIN_MS;
    const from = START_SLOT;
    const to = WINNER_SLOT + spin.landing;
    const place = (slot: number) => {
      strip.style.transform = `translate3d(${centre - slot * pitch - cardWidth / 2}px, 0, 0)`;
    };
    place(from);

    let frame = 0;
    let started = 0;
    let lastSlot = slotAt(from * pitch, pitch);
    let lastTick = 0;
    let revealTimer = 0;
    cards[lastSlot]?.classList.add('is-under');
    playStart();

    const step = (now: number) => {
      if (!started) started = now;
      const time = Math.min(1, (now - started) / duration);
      const slot = from + (to - from) * spinProgress(time);
      place(slot);
      const under = slotAt(slot * pitch, pitch);
      if (under !== lastSlot) {
        cards[lastSlot]?.classList.remove('is-under');
        cards[under]?.classList.add('is-under');
        lastSlot = under;
        if (now - lastTick >= MIN_TICK_GAP_MS) {
          lastTick = now;
          playTick(Math.pow(1 - time, 2));
        }
      }
      if (time < 1) {
        frame = requestAnimationFrame(step);
        return;
      }
      setPhase('landed');
      if (spin.jackpot) playJackpot();
      else playWin();
      const reveal = spin.jackpot ? JACKPOT_REVEAL_MS : REVEAL_MS;
      revealTimer = window.setTimeout(() => setPhase('won'), reduced ? 200 : reveal);
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(revealTimer);
      cards.forEach((card) => card.classList.remove('is-under'));
    };
  }, [spin]);

  const toggleMute = () => {
    setMuted(!muted);
    setMutedState(!muted);
    if (muted) primeSound();
  };

  const winner = spin.winner;
  const topGames = new Set(games.filter((game) => isMostPlayed(game, games)));
  return (
    <div className="picker-backdrop" role="presentation">
      <FocusContext.Provider value={focusKey}>
        <div
          ref={ref}
          className={`picker picker-${phase}${spin.jackpot ? ' is-jackpot' : ''}${topGames.size ? ' has-top' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label={t('library.picker.title')}
        >
          <div className="picker-top">
            <FocusButton
              className="picker-icon"
              aria-pressed={muted}
              aria-label={muted ? t('library.picker.soundOn') : t('library.picker.soundOff')}
              title={muted ? t('library.picker.soundOn') : t('library.picker.soundOff')}
              onClick={toggleMute}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d="M4 9v6h4l5 4V5L8 9z" />
                {muted ? <path d="M17 9l5 6M22 9l-5 6" /> : <path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12" />}
              </svg>
            </FocusButton>
            <FocusButton className="picker-icon picker-close" aria-label={t('library.detail.close')} onClick={onClose}>
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </FocusButton>
          </div>

          <p className="picker-eyebrow">{t('library.picker.eyebrow')}</p>
          <h2 className="picker-title">{t('library.picker.title')}</h2>

          <div ref={windowRef} className="picker-window">
            <div key={spin.key} ref={stripRef} className="picker-strip">
              {spin.reel.map((game, slot) => (
                <div
                  key={slot}
                  className={[
                    'picker-card',
                    game.coverUrl ? 'has-art' : '',
                    slot === WINNER_SLOT && phase !== 'spinning' ? 'is-winner' : '',
                    topGames.has(game) ? 'is-top' : '',
                  ].join(' ')}
                  style={game.coverUrl ? { backgroundImage: `url("${game.coverUrl}")` } : undefined}
                  aria-hidden="true"
                >
                  {!game.coverUrl && <BrandMark className="cover-mark" />}
                  {!game.coverUrl && <span className="picker-card-title">{game.title}</span>}
                </div>
              ))}
            </div>
            <div className="picker-marker" aria-hidden="true" />
          </div>

          <p className="picker-status" aria-live="polite">
            {phase === 'spinning' ? t('library.picker.rolling', { count: games.length }) : winner.title}
          </p>
          {spin.jackpot && phase !== 'spinning' && (
            <p className="picker-jackpot-banner" aria-hidden="true">
              {t('library.picker.jackpot')}
            </p>
          )}
        </div>

        {spin.jackpot && phase !== 'spinning' && (
          <div className="jackpot-coins" aria-hidden="true">
            {spin.coins.map((coin, i) => (
              <span
                key={i}
                style={
                  {
                    '--left': `${coin.left}%`,
                    '--delay': `${coin.delay}s`,
                    '--dur': `${coin.duration}s`,
                    '--size': `${coin.size}rem`,
                    '--drift': `${coin.drift}rem`,
                    '--spin': coin.spin,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
        )}

        {phase === 'won' && (
          <div
            className="picker-scrim"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) onClose();
            }}
          >
            <PickerResult
              game={winner}
              jackpot={spin.jackpot}
              canPlay={canPlay(winner)}
              onPlay={() => onPlay(winner)}
              onAgain={again}
            />
          </div>
        )}
      </FocusContext.Provider>
    </div>
  );
}

function PickerResult({
  game,
  jackpot,
  canPlay,
  onPlay,
  onAgain,
}: {
  game: GameDto;
  jackpot: boolean;
  canPlay: boolean;
  onPlay: () => void;
  onAgain: () => void;
}) {
  const t = useT();
  const { play, fx } = useButtonFx();
  const { ref, focusKey, focusSelf } = useFocusable({
    focusKey: 'picker-result',
    isFocusBoundary: true,
    trackChildren: true,
  });
  useEffect(() => focusSelf(), [focusSelf]);
  const art = game.heroUrl ?? game.coverUrl;

  return (
    <FocusContext.Provider value={focusKey}>
      <div ref={ref} className={jackpot ? 'picker-result is-jackpot' : 'picker-result'} role="alertdialog" aria-label={game.title}>
        <div className="picker-rays" aria-hidden="true" />
        <div
          className={art ? 'picker-result-art has-art' : 'picker-result-art'}
          style={art ? { backgroundImage: `url("${art}")` } : undefined}
        >
          {!art && <BrandMark className="detail-mark" />}
        </div>
        <div className="picker-result-main">
          <p className="picker-eyebrow">{t(jackpot ? 'library.picker.jackpotGame' : 'library.picker.yourGame')}</p>
          <h3>{game.logoUrl ? <img src={game.logoUrl} alt={game.title} /> : game.title}</h3>
          <p className="picker-result-meta">
            {t(`library.platform.${game.platform}`)} · {t(...playtimeLabel(game.playtimeMinutes))}
          </p>
          <div className="spotlight-actions">
            <FocusButton className="play" aria-disabled={!canPlay} onClick={(event) => canPlay && play(event.currentTarget, onPlay)}>
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d="M6 3l15 9-15 9z" />
              </svg>
              {game.installed ? t('library.play') : t('library.install')}
            </FocusButton>
            <FocusButton className="chip show-more" onClick={(event) => play(event.currentTarget, onAgain)}>
              {t('library.picker.again')}
            </FocusButton>
          </div>
          <p className="picker-hint">{t('library.picker.hint')}</p>
        </div>
      </div>
      {fx}
    </FocusContext.Provider>
  );
}
