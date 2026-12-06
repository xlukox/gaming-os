import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useButtonFx } from '../../shell/animations/useButtonFx';
import { FocusButton } from '../../shell/Focusable';
import { useT } from '../../shell/settings';

export interface JumpTarget {
  id: string;
  label: string;
  count: number;
}

/** Drop-down under the big panel: picking a category scrolls the library to that row. */
export function CategoryJump({ targets, leading }: { targets: JumpTarget[]; leading?: ReactNode }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const { play, fx } = useButtonFx();

  useEffect(() => {
    if (!open) return;
    const away = (event: MouseEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  const jump = (id: string) => {
    setOpen(false);
    document.getElementById(`shelf-${id}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };

  return (
    <div className="category-jump" ref={box}>
      {leading}
      {fx}
      <FocusButton className="chip" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {t('library.jump')}
        <span aria-hidden="true">{open ? '▴' : '▾'}</span>
      </FocusButton>
      {open && (
        <ul className="category-menu" role="listbox" aria-label={t('library.jump')}>
          {targets.map((target) => (
            <li key={target.id} role="option" aria-selected="false">
              <FocusButton className="category-option" onClick={(event) => play(event.currentTarget, () => jump(target.id))}>
                <span>{target.label}</span>
                <span className="shelf-count">{target.count}</span>
              </FocusButton>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
