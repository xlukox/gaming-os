import { FocusContext, useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { useEffect, useState } from 'react';
import type { GameDto, Genre, PickedExeDto } from '../../contracts/api';
import { bridge } from '../../contracts/bridge';
import { FocusButton } from '../../shell/Focusable';
import { useT } from '../../shell/settings';
import { GenrePicker } from './GenrePicker';

/**
 * Pop-up for "Add game": the user picks the program that starts the game and names it.
 * The program's path never reaches the UI; the host remembers it between the two steps.
 */
export function AddGameDialog({ onAdded, onClose }: { onAdded: (game: GameDto) => void; onClose: () => void }) {
  const t = useT();
  const [picked, setPicked] = useState<PickedExeDto | null>(null);
  const [title, setTitle] = useState('');
  const [genre, setGenre] = useState<Genre | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  // Focus stays inside the pop-up while it is open.
  const { ref, focusKey, focusSelf } = useFocusable({ focusKey: 'add-game', isFocusBoundary: true, trackChildren: true });
  useEffect(() => focusSelf(), [focusSelf]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const pick = async () => {
    setFailed(false);
    const exe = await bridge.call('library.pickExe').catch(() => {
      setFailed(true);
      return null;
    });
    if (!exe) return; // cancelled: keep whatever was chosen before
    setPicked(exe);
    setTitle(exe.suggestedTitle);
  };

  const add = async () => {
    if (!picked || busy) return;
    setBusy(true);
    try {
      onAdded(await bridge.call('library.addGame', { title, genre }));
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <div className="dialog-backdrop">
      <FocusContext.Provider value={focusKey}>
        <div ref={ref} className="dialog" role="dialog" aria-modal="true" aria-labelledby="add-game-title">
          <h2 id="add-game-title">{t('library.addGame')}</h2>
          <p className="dialog-hint">{t('library.addGame.hint')}</p>

          <div className="dialog-file">
            <span className={picked ? 'dialog-filename' : 'dialog-filename empty'}>
              {picked ? picked.fileName : t('library.addGame.noProgram')}
              {picked && <small title={picked.folder}>{picked.folder}</small>}
            </span>
            <FocusButton className={picked ? 'chip' : 'chip primary'} onClick={() => void pick()}>
              {picked ? t('library.addGame.changeProgram') : t('library.addGame.chooseProgram')}
            </FocusButton>
          </div>

          {picked && (
            <label className="dialog-field">
              <span>{t('library.addGame.name')}</span>
              <input value={title} maxLength={80} onChange={(event) => setTitle(event.target.value)} />
            </label>
          )}

          {picked && (
            <div className="dialog-field">
              <span>{t('library.addGame.genre')}</span>
              <GenrePicker value={genre} onChange={setGenre} />
            </div>
          )}

          {failed && (
            <p className="dialog-error" role="alert">
              {t('library.addGame.failed')}
            </p>
          )}

          <div className="dialog-actions">
            <FocusButton className="chip" onClick={onClose}>
              {t('library.addGame.cancel')}
            </FocusButton>
            <FocusButton className="chip primary" disabled={!picked || busy} onClick={() => void add()}>
              {t('library.addGame.add')}
            </FocusButton>
          </div>
        </div>
      </FocusContext.Provider>
    </div>
  );
}
