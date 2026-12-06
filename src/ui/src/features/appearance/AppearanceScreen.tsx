import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { ANIMATIONS, type AnimationId } from '../../shell/animations';
import { BUTTON_STYLES, type ButtonStyleId } from '../../shell/buttons';
import { ActionAnimation } from '../../shell/animations/ActionAnimation';
import { FocusButton } from '../../shell/Focusable';
import { updateSettings, useSettings, useT } from '../../shell/settings';
import { THEME_LIST, previewOf, variantOf, type Theme, type ThemeId, type VariantChoices } from '../../shell/themes';
import './appearance.css';

function ThemeGroup({
  kind,
  selectedId,
  choices,
}: {
  kind: Theme['kind'];
  selectedId: string;
  choices: VariantChoices;
}) {
  const t = useT();
  const chooseVariant = (id: ThemeId, variant: string) =>
    updateSettings({ theme: id, variants: { ...choices, [id]: variant } });
  return (
    <section aria-labelledby={`appearance-${kind}`}>
      <h2 id={`appearance-${kind}`}>{t(`appearance.${kind}`)}</h2>
      <p>{t(`appearance.${kind}Hint`)}</p>
      <div className="theme-grid">
        {THEME_LIST.filter((theme) => theme.kind === kind).map((theme) => {
          const [base, main, second] = previewOf(theme.id, choices);
          const { variants } = theme;
          const chosen = variantOf(theme.id, choices);
          return (
            <div key={theme.id} className={variants ? 'theme-item has-variants' : 'theme-item'}>
              <FocusButton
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
              {variants && (
                <div className="variant-swatches">
                  {variants.map((variant) => (
                    <FocusButton
                      key={variant.id}
                      className="variant-swatch"
                      aria-pressed={chosen === variant.id}
                      aria-label={t(`appearance.variant.${theme.id}.${variant.id}`)}
                      title={t(`appearance.variant.${theme.id}.${variant.id}`)}
                      onClick={() => chooseVariant(theme.id, variant.id)}
                      style={
                        {
                          '--s-main': variant.preview[1],
                          '--s-second': variant.preview[2],
                        } as CSSProperties
                      }
                    />
                  ))}
                </div>
              )}
            </div>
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

/** Every style as a card with sample buttons painted in that style (the .btn-demo box carries its own data-buttons). */
function ButtonGroup({ selectedId }: { selectedId: ButtonStyleId }) {
  const t = useT();
  return (
    <section aria-labelledby="appearance-buttons">
      <h2 id="appearance-buttons">{t('appearance.buttons')}</h2>
      <p>{t('appearance.buttonsHint')}</p>
      <div className="theme-grid">
        {BUTTON_STYLES.map(({ id }) => (
          <FocusButton
            key={id}
            className="theme-card button-card panel"
            aria-pressed={selectedId === id}
            onClick={() => updateSettings({ buttons: id })}
          >
            <span className="btn-demo" data-buttons={id} aria-hidden="true">
              <span className="play">{t('appearance.sampleBtnPlay')}</span>
              <span className="chip primary">{t('appearance.sampleBtnMain')}</span>
              <span className="outline">{t('appearance.sampleBtnPlain')}</span>
            </span>
            <span className="theme-name">{t(`appearance.buttonStyle.${id}`)}</span>
            <span className="theme-desc">{t(`appearance.buttonStyleDesc.${id}`)}</span>
          </FocusButton>
        ))}
      </div>
    </section>
  );
}

export function AppearancePanel() {
  const { theme, animation, buttons, variants } = useSettings();

  return (
    <div className="appearance">
      <ThemeGroup kind="classic" selectedId={theme} choices={variants} />
      <ThemeGroup kind="special" selectedId={theme} choices={variants} />
      <AnimationGroup selectedId={animation} />
      <ButtonGroup selectedId={buttons} />
    </div>
  );
}
