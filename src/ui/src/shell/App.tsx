import { init, navigateByDirection, setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { useEffect, useState } from 'react';
import { features } from './features';
import { FocusButton, FocusGroup } from './Focusable';
import { startGamepad } from './input';
import { openPowerMenu, PowerMenu } from './PowerMenu';
import { SystemStatus } from '../features/system/SystemStatus';
import { useT } from './settings';
import { ThemeBackdrop } from './ThemeBackdrop';

// DOM focus follows spatial focus, so :focus-visible, Enter and screen readers work as usual.
init({ shouldFocusDOMNode: true });

// Pop-ups that close on Escape themselves; Escape inside them must not jump to the side menu.
const POPUP = '[role="dialog"], [role="listbox"]';

export function App() {
  const t = useT();
  const [activeId, setActiveId] = useState(features[0]?.id);
  const active = features.find((feature) => feature.id === activeId);

  useEffect(
    () =>
      startGamepad((action) => {
        const focused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        if (action === 'confirm') focused?.click();
        // B is Escape: open pop-ups close themselves, otherwise the handler below goes to the side menu.
        else if (action === 'back')
          (focused ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        else if (action === 'menu') openPowerMenu();
        // Focus was lost (its button disappeared): the first direction brings it back to the screen.
        else if (!focused || focused === document.body) setFocus('content');
        else navigateByDirection(action, {});
      }),
    [],
  );

  // Capture phase: runs before a pop-up closes on the same Escape, so a pop-up does not also send focus away.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.activeElement?.closest(POPUP)) setFocus('nav');
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  return (
    <div className="shell">
      <ThemeBackdrop />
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
      <PowerMenu />
    </div>
  );
}
