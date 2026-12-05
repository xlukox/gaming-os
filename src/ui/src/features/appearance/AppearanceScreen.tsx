import type { CSSProperties } from 'react';
import { FocusButton } from '../../shell/Focusable';
import { updateSettings, useSettings, useT } from '../../shell/settings';
import { THEMES, type Theme } from '../../shell/themes';
import './appearance.css';

function ThemeGroup({ kind, selectedId }: { kind: Theme['kind']; selectedId: string }) {
  const t = useT();
  return (
    <section aria-labelledby={`appearance-${kind}`}>
      <h2 id={`appearance-${kind}`}>{t(`appearance.${kind}`)}</h2>
      <p>{t(`appearance.${kind}Hint`)}</p>
      <div className="theme-grid">
        {THEMES.filter((theme) => theme.kind === kind).map((theme) => {
          const [base, main, second] = theme.preview;
          return (
            <FocusButton
              key={theme.id}
              className="theme-card panel"
              aria-pressed={selectedId === theme.id}
              onClick={() => updateSettings({ theme: theme.id })}
              style={
                {
                  '--p-base': base,
                  '--p-main': main,
                  '--p-second': second,
                } as CSSProperties
              }
            >
              <span className="theme-preview" aria-hidden="true">
                <span className="theme-preview-bar" />
              </span>
              <span className="theme-name">{t(`appearance.theme.${theme.id}`)}</span>
              <span className="theme-desc">{t(`appearance.themeDesc.${theme.id}`)}</span>
            </FocusButton>
          );
        })}
      </div>
    </section>
  );
}

export function AppearanceScreen() {
  const t = useT();
  const { theme } = useSettings();

  return (
    <div className="appearance">
      <h1>{t('appearance.title')}</h1>
      <ThemeGroup kind="classic" selectedId={theme} />
      <ThemeGroup kind="special" selectedId={theme} />
    </div>
  );
}
