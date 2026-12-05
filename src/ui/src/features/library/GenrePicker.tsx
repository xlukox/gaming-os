import type { Genre } from '../../contracts/api';
import { FocusButton } from '../../shell/Focusable';
import { useT } from '../../shell/settings';
import { GENRES } from './categories';

/** One chip per genre; choosing the chosen genre again clears it (null = automatic or unknown). */
export function GenrePicker({ value, onChange }: { value: Genre | null; onChange: (genre: Genre | null) => void }) {
  const t = useT();
  return (
    <div className="collections-list" role="group" aria-label={t('library.genre')}>
      {GENRES.map((genre) => (
        <FocusButton key={genre} className="chip" aria-pressed={value === genre} onClick={() => onChange(value === genre ? null : genre)}>
          {t(`library.genre.${genre}`)}
        </FocusButton>
      ))}
    </div>
  );
}
