import { setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { useCallback, useEffect, useState } from 'react';
import type { BoostStateDto, GameDto, StartupAppDto, StorageDto, TweakChangeDto } from '../../contracts/api';
import { bridge } from '../../contracts/bridge';
import { FocusButton, FocusGroup } from '../../shell/Focusable';
import { useSettings, useT } from '../../shell/settings';
import { formatSize } from './size';
import './optimization.css';

// Optimization (docs/PLAN.md 3, stage 3): every change Gaming OS can make, its history, startup programs and disk space.
// Each change comes from rules/tweaks/, is confirmed here first, journaled by the host and can be undone.

const POWER = 'power-high-performance';
const APPS = 'close-background-apps';

/** A change waiting for the user's yes; shown in the panel it belongs to. */
interface Ask {
  panel: 'tweaks' | 'startup';
  text: string;
  run: () => Promise<unknown>;
}

export function OptimizationScreen() {
  const t = useT();
  const { lang } = useSettings();
  const [boost, setBoost] = useState<BoostStateDto | null>(null);
  const [history, setHistory] = useState<TweakChangeDto[]>([]);
  const [startup, setStartup] = useState<StartupAppDto[] | null>(null);
  const [storage, setStorage] = useState<StorageDto | null>(null);
  const [games, setGames] = useState<GameDto[]>([]);
  const [closeApps, setCloseApps] = useState<string[]>([]);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const reload = useCallback(
    () =>
      Promise.all([
        bridge.call('boost.state').then(setBoost),
        bridge.call('boost.history').then(setHistory),
        bridge.call('boost.startup').then(setStartup),
      ]).catch(() => setError(true)),
    [],
  );

  useEffect(() => {
    reload().then(() => setFocus('content'));
    bridge.call('boost.storage').then(setStorage, () => setError(true));
    bridge.call('library.list').then(setGames, () => setGames([])); // without it, the largest games show no titles
  }, [reload]);

  const confirm = async () => {
    if (!ask) return;
    setBusy(true);
    setError(false);
    try {
      await ask.run();
      setCloseApps([]);
    } catch {
      setError(true);
    }
    await reload();
    setBusy(false);
    close();
  };

  // The question's buttons disappear, so focus goes back to the screen instead of getting lost.
  const close = () => {
    setAsk(null);
    setFocus('content');
  };

  const open = (tweakId: string) => history.find((change) => change.tweakId === tweakId && change.revertedAt === null);
  const revert = (change: TweakChangeDto) => () => bridge.call('boost.revertChange', { changeId: change.id });
  const title = (tweakId: string) => t(`optim.tweak.${tweakId}`);
  const when = (iso: string) => new Date(iso).toLocaleString(lang, { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
  const power = open(POWER);
  const closed = open(APPS);
  const offStartup = startup?.filter((app) => !app.enabled).length ?? 0;

  const askBox = (panel: Ask['panel']) =>
    ask?.panel === panel && (
      <FocusGroup focusKey={`optim-ask-${panel}`} autoFocus className="optim-ask">
        <p>{ask.text}</p>
        <div className="optim-actions">
          <FocusButton className="outline optim-primary" disabled={busy} onClick={confirm}>
            {t('optim.yes')}
          </FocusButton>
          <FocusButton className="outline" disabled={busy} onClick={close}>
            {t('optim.cancel')}
          </FocusButton>
        </div>
      </FocusGroup>
    );

  return (
    <div className="optim">
      <header>
        <h1>{t('optimization.title')}</h1>
        <p className="optim-muted">{t('optim.subtitle')}</p>
      </header>

      {error && <p className="panel optim-message">{t('optim.error')}</p>}

      <div className="optim-grid">
        <section className="panel optim-panel" aria-labelledby="optim-tweaks">
          <h2 id="optim-tweaks">{t('optim.tweaks')}</h2>
          {askBox('tweaks')}

          <FocusGroup focusKey="optim-tweak-list" className="optim-list">
            <article className="optim-card">
              <div>
                <h3>{title(POWER)}</h3>
                <p className="optim-muted">{t('optim.why.power')}</p>
                {boost && <small>{t('optim.planNow', { plan: boost.powerPlan })}</small>}
              </div>
              {power ? (
                <FocusButton className="outline" onClick={() => setAsk({ panel: 'tweaks', text: t('optim.askRevertPower'), run: revert(power) })}>
                  {t('optim.revert')}
                </FocusButton>
              ) : boost?.highPerformance ? (
                <span className="optim-chip">{t('optim.alreadyOn')}</span>
              ) : boost && !boost.highPerformanceAvailable ? (
                <span className="optim-chip">{t('optim.notAvailable')}</span>
              ) : (
                <FocusButton
                  className="outline optim-primary"
                  disabled={!boost}
                  onClick={() =>
                    setAsk({
                      panel: 'tweaks',
                      text: t('optim.askPower', { plan: boost?.powerPlan ?? '' }),
                      run: () => bridge.call('boost.apply', { highPerformance: true, closeApps: [] }),
                    })
                  }
                >
                  {t('optim.turnOn')}
                </FocusButton>
              )}
            </article>

            <article className="optim-card optim-card-wide">
              <div>
                <h3>{title(APPS)}</h3>
                <p className="optim-muted">{t('optim.why.apps')}</p>
                {closed && <small>{t('optim.closedNow', { apps: closed.subject ?? '' })}</small>}
              </div>
              {closed ? (
                <FocusButton className="outline" onClick={() => setAsk({ panel: 'tweaks', text: t('optim.askRevertApps'), run: revert(closed) })}>
                  {t('optim.revert')}
                </FocusButton>
              ) : boost && boost.apps.length === 0 ? (
                <span className="optim-chip">{t('optim.noApps')}</span>
              ) : (
                <div className="optim-apps">
                  {boost?.apps.map((app) => (
                    <FocusButton
                      key={app.path}
                      className="outline"
                      aria-pressed={closeApps.includes(app.path)}
                      onClick={() =>
                        setCloseApps((chosen) => (chosen.includes(app.path) ? chosen.filter((path) => path !== app.path) : [...chosen, app.path]))
                      }
                    >
                      {app.name} <small>{app.memoryMb} MB</small>
                    </FocusButton>
                  ))}
                  <FocusButton
                    className="outline optim-primary"
                    disabled={closeApps.length === 0}
                    onClick={() => {
                      const names = boost?.apps.filter((app) => closeApps.includes(app.path)).map((app) => app.name) ?? [];
                      setAsk({
                        panel: 'tweaks',
                        text: t('optim.askApps', { apps: names.join(', ') }),
                        run: () => bridge.call('boost.apply', { highPerformance: false, closeApps }),
                      });
                    }}
                  >
                    {t('optim.closeChosen')}
                  </FocusButton>
                </div>
              )}
            </article>

            <article className="optim-card">
              <div>
                <h3>{title('startup-app')}</h3>
                <p className="optim-muted">{t('optim.why.startup')}</p>
                <small>{t('optim.startupOff', { count: offStartup })}</small>
              </div>
            </article>
          </FocusGroup>

          <h2 id="optim-history">{t('optim.history')}</h2>
          {history.length === 0 ? (
            <p className="optim-muted">{t('optim.historyEmpty')}</p>
          ) : (
            <FocusGroup focusKey="optim-history-list" className="optim-history">
              <ul aria-labelledby="optim-history">
                {history.map((change) => (
                  <li key={change.id}>
                    <div>
                      <span>
                        <strong>{title(change.tweakId)}</strong>
                        {change.subject && ` · ${change.subject}`}
                      </span>
                      <small className="optim-muted">
                        {when(change.appliedAt)}
                        {change.revertedAt ? ` · ${t('optim.reverted', { date: when(change.revertedAt) })}` : ` · ${t('optim.inEffect')}`}
                      </small>
                    </div>
                    {change.revertedAt === null && (
                      <FocusButton
                        className="outline"
                        onClick={() => setAsk({ panel: 'tweaks', text: t('optim.askRevert', { change: title(change.tweakId) }), run: revert(change) })}
                      >
                        {t('optim.revert')}
                      </FocusButton>
                    )}
                  </li>
                ))}
              </ul>
            </FocusGroup>
          )}
        </section>

        <div className="optim-column">
          <section className="panel optim-panel" aria-labelledby="optim-startup">
            <h2 id="optim-startup">{t('optim.startup')}</h2>
            <p className="optim-muted">{t('optim.startupNote')}</p>
            {askBox('startup')}
            {startup && startup.length === 0 && <p className="optim-muted">{t('optim.startupEmpty')}</p>}
            {startup && startup.length > 0 && (
              <FocusGroup focusKey="optim-startup-list" className="optim-history">
                <ul aria-labelledby="optim-startup">
                  {startup.map((app) => (
                    <li key={app.id}>
                      <div>
                        <strong>{app.name}</strong>
                        <small className="optim-muted">{t(app.enabled ? 'optim.startsOn' : 'optim.startsOff')}</small>
                      </div>
                      {app.locked && app.enabled ? (
                        <span className="optim-chip" title={t('optim.lockedWhy')}>
                          {t('optim.locked')}
                        </span>
                      ) : (
                        <FocusButton
                          className={app.enabled ? 'outline' : 'outline optim-primary'}
                          onClick={() =>
                            setAsk({
                              panel: 'startup',
                              text: t(app.enabled ? 'optim.askStartupOff' : 'optim.askStartupOn', { name: app.name }),
                              run: () => bridge.call('boost.setStartup', { id: app.id, enabled: !app.enabled }),
                            })
                          }
                        >
                          {t(app.enabled ? 'optim.turnOff' : 'optim.turnOn')}
                        </FocusButton>
                      )}
                    </li>
                  ))}
                </ul>
              </FocusGroup>
            )}
          </section>

          <section className="panel optim-panel" aria-labelledby="optim-storage">
            <h2 id="optim-storage">{t('optim.storage')}</h2>
            {!storage ? (
              <p className="optim-muted">{t('optim.measuring')}</p>
            ) : storage.drives.length === 0 ? (
              <p className="optim-muted">{t('optim.noGames')}</p>
            ) : (
              <>
                {storage.drives.map((drive) => {
                  const used = drive.totalBytes - drive.freeBytes;
                  const share = (bytes: number) => `${Math.min(100, (bytes / Math.max(1, drive.totalBytes)) * 100)}%`;
                  return (
                    <div key={drive.root} className="optim-drive">
                      <div className="optim-row">
                        <strong>{drive.label ? `${drive.label} (${drive.root})` : drive.root}</strong>
                        <span className="optim-muted">
                          {t('optim.free', { free: formatSize(drive.freeBytes, lang), total: formatSize(drive.totalBytes, lang) })}
                        </span>
                      </div>
                      <div
                        className="optim-meter"
                        role="img"
                        aria-label={t('optim.driveUse', { games: formatSize(drive.gamesBytes, lang), used: formatSize(used, lang) })}
                      >
                        <span className="optim-meter-games" style={{ width: share(drive.gamesBytes) }} />
                        <span className="optim-meter-other" style={{ width: share(Math.max(0, used - drive.gamesBytes)) }} />
                      </div>
                      <small className="optim-muted">{t('optim.gamesTake', { size: formatSize(drive.gamesBytes, lang) })}</small>
                    </div>
                  );
                })}
                <h3>{t('optim.largest')}</h3>
                <ol className="optim-games">
                  {storage.games.map((size) => (
                    <li key={size.gameId} className="optim-row">
                      <span>{games.find((game) => game.id === size.gameId)?.title ?? t('optim.unknownGame')}</span>
                      <span className="optim-muted">
                        {formatSize(size.bytes, lang)} · {size.root}
                      </span>
                    </li>
                  ))}
                </ol>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
