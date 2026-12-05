import { useEffect, useRef, useState } from 'react';
import { FocusButton, FocusGroup } from '../../shell/Focusable';
import { openPowerMenu } from '../../shell/PowerMenu';
import { updateSettings, useSettings, useT, type Settings } from '../../shell/settings';

const paths = {
  chevron: 'M6 9l6 6 6-6',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z',
  size: 'M4 20h6M7 20V5M4 5h6M14 20h6M17 20v-9M14 11h6',
  power: 'M12 3v8M6.3 6.8a8 8 0 1 0 11.4 0',
};

function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg className="icon" aria-hidden="true" viewBox="0 0 24 24">
      <path d={paths[name]} />
    </svg>
  );
}

const scales: Settings['scale'][] = [100, 125, 150];

/** Profile button in the top bar with a drop-down of account and app options. */
export function AccountMenu() {
  const t = useT();
  const settings = useSettings();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  // Close when focus or a click goes anywhere outside the menu (mouse, Esc, gamepad B).
  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    document.addEventListener('focusin', outside);
    document.addEventListener('pointerdown', outside);
    window.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('focusin', outside);
      document.removeEventListener('pointerdown', outside);
      window.removeEventListener('keydown', escape);
    };
  }, [open]);

  const nextScale = scales[(scales.indexOf(settings.scale) + 1) % scales.length];

  return (
    <div className="account" ref={root}>
      <FocusButton
        className="home-profile"
        aria-expanded={open}
        aria-controls="account-menu"
        onClick={() => setOpen(!open)}
      >
        <span className="avatar" aria-hidden="true">
          {t('home.player')[0]}
        </span>
        <span>
          <strong>{t('home.player')}</strong>
          <small>{t('home.level', { level: '–' })}</small>
        </span>
        <svg className="icon account-chevron" aria-hidden="true" viewBox="0 0 24 24">
          <path d={paths.chevron} />
        </svg>
      </FocusButton>

      {open && (
        <div id="account-menu" className="account-menu panel" role="dialog" aria-label={t('home.account.menu')}>
          <div className="account-head">
            <span className="avatar avatar-large" aria-hidden="true">
              {t('home.player')[0]}
            </span>
            <span>
              <strong>{t('home.player')}</strong>
              <small>{t('home.level', { level: '–' })}</small>
            </span>
          </div>

          <FocusGroup focusKey="account-menu" autoFocus className="account-items">
            <FocusButton className="account-item" aria-disabled="true">
              <Icon name="user" />
              <span>{t('home.account.profile')}</span>
              <span className="account-soon">{t('home.account.soon')}</span>
            </FocusButton>

            <p className="account-section">{t('home.account.app')}</p>

            <FocusButton
              className="account-item"
              onClick={() => updateSettings({ lang: settings.lang === 'sk' ? 'en' : 'sk' })}
            >
              <Icon name="globe" />
              <span>{t('home.account.language')}</span>
              <span className="account-value">{t('home.account.languageName')}</span>
            </FocusButton>

            <FocusButton className="account-item" onClick={() => updateSettings({ scale: nextScale })}>
              <Icon name="size" />
              <span>{t('home.account.size')}</span>
              <span className="account-value">{settings.scale} %</span>
            </FocusButton>

            <FocusButton className="account-item" onClick={openPowerMenu}>
              <Icon name="power" />
              <span>{t('shell.power.menuHint')}</span>
            </FocusButton>
          </FocusGroup>
        </div>
      )}
    </div>
  );
}
