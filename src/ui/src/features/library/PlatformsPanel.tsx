import { useEffect, useState } from 'react';
import type { PlatformStatusDto } from '../../contracts/api';
import { bridge } from '../../contracts/bridge';
import { BridgeError } from '../../contracts/webviewBridge';
import { FocusButton } from '../../shell/Focusable';
import { useT } from '../../shell/settings';
import './library.css';

const knownErrors = ['keyFormat', 'keyRejected', 'notSignedIn', 'steamMissing', 'offline', 'steamDown'];

/** Which platforms were found, what each can show, and linking the Steam account. */
export function PlatformsPanel() {
  const t = useT();
  const [platforms, setPlatforms] = useState<PlatformStatusDto[] | null>(null);
  const [apiKey, setApiKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = () => bridge.call('library.platforms').then(setPlatforms, () => setPlatforms([]));
    load();
    return bridge.on('library.changed', load);
  }, []);

  const replace = (status: PlatformStatusDto) =>
    setPlatforms((list) => list?.map((p) => (p.platform === status.platform ? status : p)) ?? null);

  const link = async () => {
    setBusy(true);
    setError(null);
    try {
      replace(await bridge.call('library.linkSteam', { apiKey }));
      setApiKey('');
    } catch (e) {
      // The host answers with a short code; anything else gets the general message.
      const code = e instanceof BridgeError || e instanceof Error ? e.message : '';
      setError(knownErrors.includes(code) ? code : 'unknown');
    } finally {
      setBusy(false);
    }
  };

  const unlink = async () => {
    setBusy(true);
    try {
      replace(await bridge.call('library.unlinkSteam'));
    } finally {
      setBusy(false);
    }
  };

  if (!platforms) return <p className="library-note">{t('library.loading')}</p>;

  return (
    <section className="platforms" aria-labelledby="platforms-title">
      <h1 id="platforms-title">{t('library.platforms.title')}</h1>
      <p className="platforms-intro">{t('library.platforms.intro')}</p>
      <ul>
        {platforms.map((p) => (
          <li key={p.platform} className={p.detected ? 'found' : 'missing'}>
            <div className="platform-head">
              <strong>{t(`library.platform.${p.platform}`)}</strong>
              <span>
                {p.detected
                  ? t('library.platforms.games', { count: p.gameCount })
                  : t('library.platforms.notFound')}
              </span>
            </div>
            {p.platform !== 'manual' && !p.canListOwned && p.detected && (
              <p className="platform-note">{t('library.platforms.installedOnly')}</p>
            )}
            {p.platform === 'steam' && p.detected && (
              <div className="steam-link">
                {p.linked ? (
                  <>
                    <p>{t('library.steam.linked')}</p>
                    <FocusButton className="chip" disabled={busy} onClick={unlink}>
                      {t('library.steam.unlink')}
                    </FocusButton>
                  </>
                ) : (
                  <>
                    <p>{t('library.steam.explain')}</p>
                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        void link();
                      }}
                    >
                      <input
                        type="password"
                        autoComplete="off"
                        spellCheck={false}
                        value={apiKey}
                        onChange={(event) => setApiKey(event.target.value)}
                        placeholder={t('library.steam.keyPlaceholder')}
                        aria-label={t('library.steam.keyPlaceholder')}
                      />
                      <FocusButton className="chip primary" disabled={busy || !apiKey.trim()} onClick={() => void link()}>
                        {busy ? t('library.steam.linking') : t('library.steam.link')}
                      </FocusButton>
                    </form>
                    {error && (
                      <p className="platform-error" role="alert">
                        {t(`library.steamError.${error}`)}
                      </p>
                    )}
                  </>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
