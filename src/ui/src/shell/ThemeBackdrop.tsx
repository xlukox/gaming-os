import { useSettings } from './settings';
import { themeById } from './themes';
import './themes.css';

const PARTICLES = 34;

/** Scenery of the special themes: a still scene behind the interface and, for snow and petals, falling pieces on top. */
export function ThemeBackdrop() {
  const { theme } = useSettings();
  const fx = themeById(theme).fx;
  if (!fx) return null;
  const falling = fx === 'snow' || fx === 'petals';

  return (
    <>
      <div className="theme-scene" data-fx={fx} aria-hidden="true" />
      {falling && (
        <div className="theme-particles" data-fx={fx} aria-hidden="true">
          {Array.from({ length: PARTICLES }, (_, i) => (
            <span
              key={i}
              style={{
                left: `${(i * 29 + (i % 3) * 7) % 100}%`,
                animationDelay: `${-((i * 37) % 120) / 10}s`,
                animationDuration: `${9 + ((i * 7) % 9)}s`,
                width: `${0.35 + ((i * 13) % 6) / 10}rem`,
                height: `${0.35 + ((i * 13) % 6) / 10}rem`,
                opacity: 0.35 + ((i * 11) % 6) / 10,
              }}
            />
          ))}
        </div>
      )}
    </>
  );
}
