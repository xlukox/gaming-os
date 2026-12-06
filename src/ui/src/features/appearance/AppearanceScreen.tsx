import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { ANIMATIONS, type AnimationId } from '../../shell/animations';
import { ActionAnimation } from '../../shell/animations/ActionAnimation';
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

/** A small window that plays the animation on a sample button, over and over, while it is open. */
function AnimationPreview({ id, onLeft }: { id: AnimationId; onLeft: boolean }) {
  const t = useT();
  const stage = useRef<HTMLDivElement>(null);
  const [run, setRun] = useState(0);
  const pause = useRef<ReturnType<typeof setTimeout>>(undefined);
  const again = useCallback(() => {
    pause.current = setTimeout(() => setRun((n) => n + 1), 900);
  }, []);
  useEffect(() => () => clearTimeout(pause.current), []);

  return (
    <div className={onLeft ? 'animation-preview panel on-left' : 'animation-preview panel'} aria-hidden="true">
      <span className="animation-preview-label">{t('appearance.preview')}</span>
      <div className="animation-stage" ref={stage}>
        <span className="animation-sample">{t('appearance.sampleButton')}</span>
        <ActionAnimation key={run} animation={id} targets={['.animation-sample']} scope={stage} onDone={again} />
      </div>
    </div>
  );
}

function AnimationGroup({ selectedId }: { selectedId: AnimationId }) {
  const t = useT();
  // Pointer over a card or gamepad focus on it opens its preview.
  const [previewId, setPreviewId] = useState<AnimationId | null>(null);
  const [onLeft, setOnLeft] = useState(false);
  const open = (id: AnimationId, card: HTMLElement) => {
    // The preview is about 23rem wide; open it on the left when the card sits near the right edge.
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    setOnLeft(card.getBoundingClientRect().right + 23 * rem > innerWidth);
    setPreviewId(id);
  };
  return (
    <section aria-labelledby="appearance-animations">
      <h2 id="appearance-animations">{t('appearance.animations')}</h2>
      <p>{t('appearance.animationsHint')}</p>
      <div className="theme-grid">
        {ANIMATIONS.map(({ id }) => (
          <div key={id} className="animation-item">
            <FocusButton
              className="theme-card animation-card panel"
              aria-pressed={selectedId === id}
              onClick={() => updateSettings({ animation: id })}
              onMouseEnter={(event) => open(id, event.currentTarget)}
              onMouseLeave={() => setPreviewId((current) => (current === id ? null : current))}
              onFocus={(event) => open(id, event.currentTarget)}
              onBlur={() => setPreviewId((current) => (current === id ? null : current))}
            >
              <span className={`animation-thumb ${id}`} aria-hidden="true">
                <span className="animation-thumb-target" />
              </span>
              <span className="theme-name">{t(`appearance.animation.${id}`)}</span>
              <span className="theme-desc">{t(`appearance.animationDesc.${id}`)}</span>
            </FocusButton>
            {previewId === id && id !== 'none' && <AnimationPreview id={id} onLeft={onLeft} />}
          </div>
        ))}
      </div>
    </section>
  );
}

export function AppearanceScreen() {
  const t = useT();
  const { theme, animation } = useSettings();

  return (
    <div className="appearance">
      <h1>{t('appearance.title')}</h1>
      <ThemeGroup kind="classic" selectedId={theme} />
      <ThemeGroup kind="special" selectedId={theme} />
      <AnimationGroup selectedId={animation} />
    </div>
  );
}
