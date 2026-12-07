import { init, navigateByDirection, setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { useEffect, useState } from 'react';
import { features } from './features';
import { FocusButton, FocusGroup } from './Focusable';
import { startGamepad } from './input';
import { SystemStatus } from '../features/system/SystemStatus';
import { useT } from './settings';
import { ButtonFxHost } from './animations/ButtonFxHost';
import { ThemeBackdrop } from './ThemeBackdrop';

// DOM focus follows spatial focus, so :focus-visible, Enter and screen readers work as usual.
init({ shouldFocusDOMNode: true });

export function App() {
  const t = useT();
  const [activeId, setActiveId] = useState(features[0]?.id);
  const active = features.find((feature) => feature.id === activeId);

  useEffect(
    () =>
      startGamepad((action) => {
        if (action === 'confirm') (document.activeElement as HTMLElement | null)?.click();
        else if (action === 'back') setFocus('nav');
        else navigateByDirection(action, {});
      }),
    [],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setFocus('nav');
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="shell">
      <ThemeBackdrop />
      <ButtonFxHost />
      <nav className="rail" aria-label={t('app.name')}>
        <p className="rail-name">
          <svg aria-hidden="true" viewBox="0 0 30 30">
            <path d="M3 5h24L15 27z" fill="none" stroke="var(--violet)" strokeWidth="3" strokeLinejoin="round" />
            <path d="M10 10h10l-5 9z" fill="var(--lilac)" />
          </svg>
          {t('app.name')}
        </p>
        <FocusGroup focusKey="nav" className="rail-items">
          {features.map((feature) => (
            <FocusButton
              key={feature.id}
              className="rail-item"
              aria-current={feature.id === activeId ? 'page' : undefined}
              onClick={() => setActiveId(feature.id)}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d={feature.icon} />
              </svg>
              {t(feature.titleKey)}
              {feature.badge !== undefined && <span className="rail-badge">{feature.badge}</span>}
            </FocusButton>
          ))}
        </FocusGroup>
        <SystemStatus />
      </nav>
      <main className="stage">
        {active && (
          <FocusGroup key={active.id} focusKey="content" autoFocus className="screen">
            <active.Screen />
          </FocusGroup>
        )}
      </main>
    </div>
  );
}
