import { useState } from 'react';
import { FocusButton } from '../../shell/Focusable';
import { updateSettings, useSettings, useT, type Settings } from '../../shell/settings';
import { AppearancePanel } from '../appearance/AppearanceScreen';
import { PlatformsPanel } from '../library/PlatformsPanel';
import './settings.css';

const LANGS: { value: Settings['lang']; label: string }[] = [
  { value: 'sk', label: 'Slovenčina' },
  { value: 'en', label: 'English' },
];
const SCALES: Settings['scale'][] = [100, 125, 150];

const TABS = [
  { id: 'general', icon: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2' },
  { id: 'appearance', icon: 'M18 3l3 3-9 9-3-3zM9 12c-2.5 0-4 1.5-4 4 0 1.5-.8 2.7-2 3.5 3 1.2 8-.5 8-4.5' },
  { id: 'platforms', icon: 'M4 6h16v10H4zM8 20h8M12 16v4' },
] as const;
type TabId = (typeof TABS)[number]['id'];

function GeneralPanel() {
  const t = useT();
  const settings = useSettings();

  return (
    <>
      <section aria-labelledby="settings-lang">
        <h2 id="settings-lang">{t('settings.language')}</h2>
        <div className="settings-options">
          {LANGS.map(({ value, label }) => (
            <FocusButton
              key={value}
              className="option"
              aria-pressed={settings.lang === value}
              onClick={() => updateSettings({ lang: value })}
            >
              {label}
            </FocusButton>
          ))}
        </div>
      </section>

      <section aria-labelledby="settings-scale">
        <h2 id="settings-scale">{t('settings.scale')}</h2>
        <p>{t('settings.scaleHint')}</p>
        <div className="settings-options">
          {SCALES.map((scale) => (
            <FocusButton
              key={scale}
              className="option"
              aria-pressed={settings.scale === scale}
              onClick={() => updateSettings({ scale })}
            >
              {scale} %
            </FocusButton>
          ))}
        </div>
      </section>

      <section aria-labelledby="settings-window">
        <h2 id="settings-window">{t('settings.window')}</h2>
        <p>{t('settings.windowHint')}</p>
        <div className="settings-options">
          {([false, true] as const).map((fullscreen) => (
            <FocusButton
              key={String(fullscreen)}
              className="option"
              aria-pressed={settings.fullscreen === fullscreen}
              onClick={() => updateSettings({ fullscreen })}
            >
              {t(fullscreen ? 'settings.windowFullscreen' : 'settings.windowBorderless')}
            </FocusButton>
          ))}
        </div>
      </section>
    </>
  );
}

export function SettingsScreen() {
  const t = useT();
  const [tab, setTab] = useState<TabId>('general');

  return (
    <div className="settings">
      <h1>{t('settings.title')}</h1>
      <nav className="settings-nav" aria-label={t('settings.title')}>
        {TABS.map(({ id, icon }) => (
          <FocusButton
            key={id}
            className="settings-tab"
            aria-current={tab === id ? 'page' : undefined}
            onClick={() => setTab(id)}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d={icon} />
            </svg>
            {t(`settings.tab.${id}`)}
          </FocusButton>
        ))}
      </nav>

      <div className="settings-body">
        {tab === 'general' && <GeneralPanel />}
        {tab === 'appearance' && <AppearancePanel />}
        {tab === 'platforms' && <PlatformsPanel />}
      </div>
    </div>
  );
}
