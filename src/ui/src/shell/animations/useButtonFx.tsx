import { useCallback, useRef, useState, type ReactNode } from 'react';
import { ActionAnimation } from './ActionAnimation';

/** True while ButtonFxHost re-sends a click it held back: the animation already played, so the action runs at once. */
export const replay = { active: false };

/**
 * Plays the animation chosen in Appearance on the button that was just clicked, then runs the button's action.
 * Render `fx` somewhere in the screen; call `play(button, action)` from the button's click handler.
 * A second click while an animation is still playing is ignored, so an action never runs twice.
 */
export function useButtonFx(): { play: (button: HTMLElement, action: () => void) => void; fx: ReactNode } {
  const [run, setRun] = useState<{ key: number; selector: string } | null>(null);
  const pending = useRef<{ element: HTMLElement; action: () => void } | null>(null);
  const counter = useRef(0);

  const play = useCallback((button: HTMLElement, action: () => void) => {
    if (replay.active) {
      action();
      return;
    }
    if (pending.current) return;
    const key = ++counter.current;
    // The animation finds its target by a selector, so the button gets a short-lived marker.
    button.setAttribute('data-fx', String(key));
    pending.current = { element: button, action };
    setRun({ key, selector: `[data-fx="${key}"]` });
  }, []);

  const done = useCallback(() => {
    const current = pending.current;
    pending.current = null;
    setRun(null);
    current?.element.removeAttribute('data-fx');
    current?.action();
  }, []);

  const fx = run ? <ActionAnimation key={run.key} targets={[run.selector]} onDone={done} /> : null;
  return { play, fx };
}
