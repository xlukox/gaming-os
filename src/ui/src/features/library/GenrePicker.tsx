import type { Genre } from '../../contracts/api';
import { FocusButton } from '../../shell/Focusable';
import { useT } from '../../shell/settings';
import { GENRES, MAX_GENRES } from './categories';

/**
 * One chip per category. Choosing a chip adds it (the new one goes last), choosing a chosen one removes it.
 * Once MAX_GENRES are chosen the others cannot be added until one is removed.
 */
export function GenrePicker({ value, onChange }: { value: Genre[]; onChange: (genres: Genre[]) => void }) {
  const t = useT();
  const full = value.length >= MAX_GENRES;
  return (
    <div className="collections-list" role="group" aria-label={t('library.genre')}>
      {GENRES.map((genre) => {
        const chosen = value.includes(genre);
        return (
          <FocusButton
            key={genre}
            className="chip"
            aria-pressed={chosen}
            aria-disabled={!chosen && full}
            onClick={() => {
              if (chosen) onChange(value.filter((g) => g !== genre));
              else if (!full) onChange([...value, genre]);
            }}
          >
            {t(`library.genre.${genre}`)}
          </FocusButton>
        );
      })}
    </div>
  );
}
