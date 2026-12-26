import { useEffect, useState } from 'react';
import { bridge } from '../../contracts/bridge';
import type { BoostStateDto, HardwareInfoDto, LoadDto } from '../../contracts/api';
import { FocusButton, FocusGroup } from '../../shell/Focusable';
import { useSettings, useT } from '../../shell/settings';
import { isDriverOld } from './driverAge';

type Step = 'choose' | 'confirm';

/** Pop-over next to the rail: what the PC is, its GPU driver, and Boost (choose → confirm → revert). */
export function SystemDetail({ load }: { load: LoadDto | null }) {
  const t = useT();
  const { lang } = useSettings();
  const [info, setInfo] = useState<HardwareInfoDto | null>(null);
  const [boost, setBoost] = useState<BoostStateDto | null>(null);
  const [highPerformance, setHighPerformance] = useState(false);
  const [closeApps, setCloseApps] = useState<string[]>([]);
  const [step, setStep] = useState<Step>('choose');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    bridge.call('hardware.info').then(setInfo, () => setError(true));
    bridge.call('boost.state').then(setBoost, () => setError(true));
  }, []);

  const run = (call: () => Promise<BoostStateDto>) => {
    setBusy(true);
    setError(false);
    call()
      .then(
        (next) => {
          setBoost(next);
          setStep('choose');
          setHighPerformance(false);
          setCloseApps([]);
        },
        () => setError(true),
      )
      .finally(() => setBusy(false));
  };

  const locale = lang === 'sk' ? 'sk-SK' : 'en-GB';
  const date = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString(locale);
  const gb = (value: number) => value.toLocaleString(locale, { maximumFractionDigits: 1 });
  const offerPower = boost !== null && boost.highPerformanceAvailable && !boost.highPerformance;
  const chosenApps = boost?.apps.filter((app) => closeApps.includes(app.path)) ?? [];
  const nothingChosen = !highPerformance && closeApps.length === 0;
  const driverOld = isDriverOld(info?.driverDate ?? null, new Date());

  return (
    <div id="system-detail" className="system-detail panel" role="dialog" aria-label={t('system.detail')}>
      <div className="system-detail-body">
        <section className="system-block">
          <h3>{t('system.pc')}</h3>
          <dl className="system-facts">
            <dt>CPU</dt>
            <dd>{info?.cpuName ?? '…'}</dd>
            <dt>GPU</dt>
            <dd>{info ? (info.gpuName ?? t('system.unknown')) : '…'}</dd>
            <dt>RAM</dt>
            <dd>{load ? t('system.ramUse', { used: gb(load.ramUsedGb), total: gb(load.ramTotalGb) }) : '…'}</dd>
          </dl>
        </section>

        {info?.driverVersion && (
          <section className="system-block">
            <h3>{t('system.driver')}</h3>
            <p>
              {info.driverVersion}
              {info.driverDate && ` · ${date(info.driverDate)}`}
            </p>
            <p className={driverOld ? 'system-warn' : 'system-ok'}>
              {t(driverOld ? 'system.driverOld' : 'system.driverRecent')}
            </p>
            {driverOld && info.gpuVendor !== 'other' && (
              <FocusGroup focusKey="system-driver">
                <FocusButton
                  className="system-item"
                  onClick={() => bridge.call('hardware.openDriverPage').catch(() => setError(true))}
                >
                  {t('system.driverPage')}
                </FocusButton>
              </FocusGroup>
            )}
          </section>
        )}

        <section className="system-block">
          <h3>Boost</h3>
          {boost === null ? (
            <p>…</p>
          ) : (
            // Remounts on every step, so focus lands on the step's first control (the old one is gone).
            <FocusGroup key={boost.active ? 'active' : step} focusKey="system-boost" autoFocus className="system-block">
              {boost.active ? (
                <>
                  <p className="system-ok">{t('system.boostOn')}</p>
                  <ul className="system-list">
                    <li>{t('system.planActive', { plan: boost.powerPlan })}</li>
                    {boost.closedApps.length > 0 && (
                      <li>{t('system.closed', { apps: boost.closedApps.join(', ') })}</li>
                    )}
                  </ul>
                  <FocusButton
                    className="system-action"
                    disabled={busy}
                    onClick={() => run(() => bridge.call('boost.revert'))}
                  >
                    {t('system.revert')}
                  </FocusButton>
                  <p className="system-note">{t('system.revertNote')}</p>
                </>
              ) : step === 'confirm' ? (
                <>
                  <p>{t('system.confirmIntro')}</p>
                  <ul className="system-list">
                    {highPerformance && <li>{t('system.planChange', { from: boost.powerPlan })}</li>}
                    {chosenApps.length > 0 && (
                      <li>{t('system.willClose', { apps: chosenApps.map((app) => app.name).join(', ') })}</li>
                    )}
                  </ul>
                  <p className="system-note">{t('system.confirmNote')}</p>
                  <div className="system-row">
                    <FocusButton
                      className="system-action"
                      disabled={busy}
                      onClick={() => run(() => bridge.call('boost.apply', { highPerformance, closeApps }))}
                    >
                      {t('system.confirm')}
                    </FocusButton>
                    <FocusButton className="system-item" disabled={busy} onClick={() => setStep('choose')}>
                      {t('system.back')}
                    </FocusButton>
                  </div>
                </>
              ) : (
                <>
                  <p className="system-note">{t('system.boostIntro')}</p>
                  {offerPower ? (
                    <FocusButton
                      className="system-item"
                      aria-pressed={highPerformance}
                      onClick={() => setHighPerformance(!highPerformance)}
                    >
                      <span className="system-check" aria-hidden="true" />
                      <span>{t('system.highPerformance')}</span>
                      <small>{t('system.planNow', { plan: boost.powerPlan })}</small>
                    </FocusButton>
                  ) : (
                    <p className="system-note">
                      {t(boost.highPerformance ? 'system.alreadyHigh' : 'system.noHighPerformance')}
                    </p>
                  )}
                  {boost.apps.length > 0 && <p className="system-sub">{t('system.appsTitle')}</p>}
                  {boost.apps.map((app) => (
                    <FocusButton
                      key={app.path}
                      className="system-item"
                      aria-pressed={closeApps.includes(app.path)}
                      onClick={() =>
                        setCloseApps(
                          closeApps.includes(app.path)
                            ? closeApps.filter((p) => p !== app.path)
                            : [...closeApps, app.path],
                        )
                      }
                    >
                      <span className="system-check" aria-hidden="true" />
                      <span>{app.name}</span>
                      <small>{t('system.memory', { mb: app.memoryMb })}</small>
                    </FocusButton>
                  ))}
                  <FocusButton className="system-action" disabled={nothingChosen} onClick={() => setStep('confirm')}>
                    {t('system.boost')}
                  </FocusButton>
                </>
              )}
            </FocusGroup>
          )}
          {error && <p className="system-warn">{t('system.error')}</p>}
        </section>
      </div>
    </div>
  );
}
