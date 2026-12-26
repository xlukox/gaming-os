import { useEffect, useRef } from 'react';
import { BUTTON_SCOPE } from '../buttons';
import { useSettings } from '../settings';
import { replay, useButtonFx } from './useButtonFx';

/**
 * Plays the animation chosen in Appearance on every button that wears the button style (BUTTON_SCOPE), anywhere
 * in the app: the click is held back, the animation plays on the button, then the click is sent again.
 * "Show more" is left out: it plays its own animation on the game card.
 */
export function ButtonFxHost() {
  const { play, fx } = useButtonFx();
  const { animation } = useSettings();
  const enabled = useRef(animation !== 'none');
  enabled.current = animation !== 'none';

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (replay.active || !enabled.current) return;
      const button = (event.target as Element | null)?.closest<HTMLElement>(BUTTON_SCOPE);
      if (!button || button.matches('.show-more') || button.closest('.btn-demo')) return;
      if ((button as HTMLButtonElement).disabled || button.getAttribute('aria-disabled') === 'true') return;
      event.preventDefault();
      event.stopPropagation();
      play(button, () => {
        replay.active = true;
        try {
          button.click();
        } finally {
          replay.active = false;
        }
      });
    };
    // Capture phase: runs before the button's own handler, which then runs on the re-sent click.
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [play]);

  return <>{fx}</>;
}
