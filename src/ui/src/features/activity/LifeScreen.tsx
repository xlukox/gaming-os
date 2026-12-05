import { setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { useEffect, useState, type CSSProperties } from 'react';
import type { ActivityStatsDto, GameDto, PlayTimeDto } from '../../contracts/api';
import { bridge } from '../../contracts/bridge';
import { FocusButton, FocusGroup } from '../../shell/Focusable';
import { useSettings, useT } from '../../shell/settings';
import { days, duration, libraryMinutes, topRows } from './lifeData';
import './life.css';

// My Gaming Life (docs/PLAN.md, stage 2): how much the user plays, only from sessions Gaming OS recorded.
// The all-time total is the library's playtime, which includes what the platforms (Steam) know from before.

export function LifeScreen() {
  const t = useT();
  const { lang } = useSettings();
  const [stats, setStats] = useState<ActivityStatsDto | null>(null);
  const [games, setGames] = useState<GameDto[]>([]);
  const [error, setError] = useState(false);
  const [byWeek, setByWeek] = useState(false);
  const recorded = stats?.hasSessions ?? false;

  useEffect(() => {
    bridge.call('activity.stats').then(setStats, () => setError(true));
    bridge.call('library.list').then(setGames, () => setGames([])); // without the library, titles and the total are missing
  }, []);

  // The screen's buttons appear only after the stats arrive, too late for the shell's own focus on opening.
  useEffect(() => {
    if (recorded) setFocus('content');
  }, [recorded]);

  const time = (minutes: number) => t(...duration(minutes));
  const total = libraryMinutes(games);
  const date = (iso: string) => new Date(`${iso}T12:00`).toLocaleDateString(lang, { day: 'numeric', month: 'numeric', weekday: byWeek ? undefined : 'short' });
  const periods: PlayTimeDto[] = stats ? (byWeek ? stats.weeks : stats.days) : [];
  const most = Math.max(1, ...periods.map((period) => period.minutes));

  return (
    <div className="life">
      <header>
        <h1>{t('life.title')}</h1>
        <p className="life-muted">{t('life.subtitle')}</p>
      </header>

      <div className="life-tiles">
        <Tile label={t('life.week')} value={recorded ? time(stats!.weekMinutes) : '–'} />
        <Tile label={t('life.month')} value={recorded ? time(stats!.monthMinutes) : '–'} />
        <Tile label={t('life.total')} value={total === null ? '–' : time(total)} note={t('life.totalNote')} />
        <Tile
          label={t('life.streak')}
          value={recorded ? t(...days(stats!.currentStreak, lang)) : '–'}
          note={recorded ? t('life.longest', { days: t(...days(stats!.longestStreak, lang)) }) : undefined}
        />
      </div>

      {error && <p className="panel life-message">{t('life.error')}</p>}
      {stats && !recorded && <p className="panel life-message">{t('life.empty')}</p>}

      {recorded && (
        <div className="life-row">
          <section className="panel life-chart" aria-labelledby="life-chart-title">
            <div className="life-head">
              <h2 id="life-chart-title">{t('life.chart')}</h2>
              <FocusGroup focusKey="life-period" className="life-toggle">
                <FocusButton className="outline" aria-pressed={!byWeek} onClick={() => setByWeek(false)}>
                  {t('life.byDay')}
                </FocusButton>
                <FocusButton className="outline" aria-pressed={byWeek} onClick={() => setByWeek(true)}>
                  {t('life.byWeek')}
                </FocusButton>
              </FocusGroup>
            </div>
            <div className="bars" role="list">
              {periods.map((period) => {
                const label = `${byWeek ? t('life.weekOf', { date: date(period.date) }) : date(period.date)}: ${time(period.minutes)}`;
                return (
                  <span
                    key={period.date}
                    role="listitem"
                    aria-label={label}
                    title={label}
                    className={period.minutes === 0 ? 'life-bar-empty' : undefined}
                    style={{ height: `${Math.max(2, (period.minutes / most) * 100)}%` }}
                  />
                );
              })}
            </div>
            <div className="life-axis life-muted" aria-hidden="true">
              <span>{t(byWeek ? 'life.chartFrom12' : 'life.chartFrom30')}</span>
              <span>{t(byWeek ? 'life.thisWeek' : 'life.today')}</span>
            </div>
          </section>

          <section className="panel life-top" aria-labelledby="life-top-title">
            <h2 id="life-top-title">{t('life.top')}</h2>
            {stats!.topGames.length === 0 ? (
              <p className="life-muted">{t('life.topEmpty')}</p>
            ) : (
              <ol>
                {topRows(stats!.topGames, games).map((row) => (
                  <li key={row.gameId} style={{ '--game': row.game?.accentColor ?? 'var(--violet)' } as CSSProperties}>
                    {row.game?.coverUrl ? <img src={row.game.coverUrl} alt="" /> : <span className="life-cover" />}
                    <div>
                      <div className="life-game">
                        <strong>{row.game?.title ?? t('life.unknownGame')}</strong>
                        <span>{time(row.minutes)}</span>
                      </div>
                      <span className="life-share" style={{ width: `${row.share}%` }} />
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="panel stat life-tile">
      <span>{label}</span>
      <strong>{value}</strong>
      {note && <small>{note}</small>}
    </div>
  );
}
