// How big the big game panel at the top of the library is. The choice is remembered between launches.
export type SpotlightSize = 'full' | 'compact' | 'hidden';

const KEY = 'gamingos.library.spotlight';

export function parseSize(raw: string | null): SpotlightSize {
  return raw === 'compact' || raw === 'hidden' ? raw : 'full';
}

export function loadSize(): SpotlightSize {
  try {
    return parseSize(localStorage.getItem(KEY));
  } catch {
    return 'full';
  }
}

export function saveSize(size: SpotlightSize): void {
  try {
    localStorage.setItem(KEY, size);
  } catch {
    // A convenience only; failing to remember it must not break the screen.
  }
}
