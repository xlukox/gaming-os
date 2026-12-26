import { FocusContext, getCurrentFocusKey, setFocus, useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { useEffect, useRef, useState } from 'react';
import { bridge } from '../contracts/bridge';
import { FocusButton } from './Focusable';
import { useT } from './settings';

let show: (() => void) | undefined;

/** Opens the minimize / quit pop-up (gamepad Menu button, account menu). */
export function openPowerMenu() {
  show?.();
}

/** Pop-up to minimize or quit Gaming OS; quitting asks once more. */
export function PowerMenu() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    show = () => setOpen(true);
    return () => (show = undefined);
  }, []);
  return open ? <PowerDialog onClose={() => setOpen(false)} /> : null;
}

function PowerDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const [confirm, setConfirm] = useState(false);
  const returnTo = useRef(getCurrentFocusKey());
  const { ref, focusKey, focusSelf } = useFocusable({ focusKey: 'power-menu', isFocusBoundary: true, trackChildren: true });

  // Back on the button that was focused before, so the gamepad does not lose its place.
  const close = () => {
    onClose();
    setTimeout(() => setFocus(returnTo.current), 0);
  };

  useEffect(() => focusSelf(), [focusSelf, confirm]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="power-backdrop" onMouseDown={(event) => event.target === event.currentTarget && close()}>
      <FocusContext.Provider value={focusKey}>
        <div ref={ref} className="power panel" role="dialog" aria-modal="true" aria-labelledby="power-title">
          {confirm ? (
            <>
              <h2 id="power-title">{t('shell.power.confirm')}</h2>
              <p>{t('shell.power.confirmHint')}</p>
              <div className="power-row">
                <FocusButton className="outline" onClick={close}>
                  {t('shell.power.cancel')}
                </FocusButton>
                <FocusButton className="outline" onClick={() => void bridge.call('window.close')}>
                  {t('shell.power.quit')}
                </FocusButton>
              </div>
            </>
          ) : (
            <>
              <h2 id="power-title">{t('app.name')}</h2>
              <FocusButton
                className="outline"
                onClick={() => {
                  void bridge.call('window.minimize');
                  close();
                }}
              >
                {t('shell.power.minimize')}
              </FocusButton>
              <FocusButton className="outline" onClick={() => setConfirm(true)}>
                {t('shell.power.quit')}
              </FocusButton>
              <FocusButton className="outline" onClick={close}>
                {t('shell.power.cancel')}
              </FocusButton>
            </>
          )}
        </div>
      </FocusContext.Provider>
    </div>
  );
}
