import type { GameDto, Genre } from '../../contracts/api';

/** One entry of the category bar. `label` is a translation key, except for the user's own collections. */
export interface Category {
  id: string;
  label: string;
  translate: boolean;
  count: number;
}

/** The categories in the order their rows appear. A game appears in the row of each of its categories; one without any is filed under 'other'. */
/** Most categories one game can have. */
export const MAX_GENRES = 5;

export const GENRES: Genre[] = [
  'action', 'shooter', 'rpg', 'mmorpg', 'moba', 'coop', 'adventure', 'strategy', 'simulation', 'racing', 'sports',
  'fighting', 'survival', 'horror', 'puzzle', 'casual', 'indie',
];

/** How long a game counts as "recently played". */
export const RECENT_DAYS = 14;

const isRecent = (game: GameDto, now: Date) =>
  game.lastPlayedAt !== null && now.getTime() - new Date(game.lastPlayedAt).getTime() <= RECENT_DAYS * 86_400_000;

/**
 * Categories: the fixed ones, then each genre and each of the user's collections that has at least one game.
 * Platforms are deliberately not categories: a game shows its platform as a label instead.
 */
export function buildCategories(games: GameDto[], now = new Date()): Category[] {
  const fixed: Category[] = [
    { id: 'all', label: 'library.category.all', translate: true, count: games.length },
    { id: 'installed', label: 'library.category.installed', translate: true, count: games.filter((g) => g.installed).length },
    { id: 'recent', label: 'library.category.recent', translate: true, count: games.filter((g) => isRecent(g, now)).length },
    { id: 'favorites', label: 'library.category.favorites', translate: true, count: games.filter((g) => g.favorite).length },
  ];
  const notInstalled = games.filter((g) => !g.installed).length;
  if (notInstalled > 0)
    fixed.splice(2, 0, { id: 'notInstalled', label: 'library.category.notInstalled', translate: true, count: notInstalled });

  const genres: Category[] = GENRES.map((genre) => ({
    id: `genre:${genre}`,
    label: `library.genre.${genre}`,
    translate: true,
    count: games.filter((g) => g.genres.includes(genre)).length,
  })).filter((c) => c.count > 0);
  // Games without a genre only get a row of their own when there are genre rows to tell them apart from.
  const noGenre = games.filter((g) => g.genres.length === 0).length;
  if (genres.length > 0 && noGenre > 0)
    genres.push({ id: 'genre:other', label: 'library.genre.other', translate: true, count: noGenre });

  const names = [...new Set(games.flatMap((g) => g.collections))].sort((a, b) => a.localeCompare(b));
  const collections = names.map((name) => ({
    id: `collection:${name}`,
    label: name,
    translate: false,
    count: games.filter((g) => g.collections.includes(name)).length,
  }));

  return [...fixed, ...genres, ...collections];
}

/** Most played first; games with no known playtime go last. Ties keep the library's order. */
export function byPlaytime(games: GameDto[]): GameDto[] {
  return games
    .map((g, i) => ({ g, i }))
    .sort((a, b) => (b.g.playtimeMinutes ?? 0) - (a.g.playtimeMinutes ?? 0) || a.i - b.i)
    .map((x) => x.g);
}

/** The games of one category. "Ready to play" is sorted most played first, "recently played" newest first; everything else keeps the library's order. */
export function filterGames(games: GameDto[], categoryId: string, now = new Date()): GameDto[] {
  if (categoryId === 'installed') return byPlaytime(games.filter((g) => g.installed));
  if (categoryId === 'notInstalled') return games.filter((g) => !g.installed);
  if (categoryId === 'favorites') return games.filter((g) => g.favorite);
  if (categoryId === 'recent')
    return games
      .filter((g) => isRecent(g, now))
      .sort((a, b) => new Date(b.lastPlayedAt!).getTime() - new Date(a.lastPlayedAt!).getTime());
  if (categoryId === 'genre:other') return games.filter((g) => g.genres.length === 0);
  if (categoryId.startsWith('genre:')) return games.filter((g) => g.genres.includes(categoryId.slice('genre:'.length) as Genre));
  if (categoryId.startsWith('collection:')) {
    const name = categoryId.slice('collection:'.length);
    return games.filter((g) => g.collections.includes(name));
  }
  return games;
}

/** Adds or removes one collection name; names compare without regard to letter case. */
export function toggleCollection(collections: string[], name: string): string[] {
  const trimmed = name.trim();
  if (!trimmed) return collections;
  const has = collections.some((c) => c.toLocaleLowerCase() === trimmed.toLocaleLowerCase());
  return has ? collections.filter((c) => c.toLocaleLowerCase() !== trimmed.toLocaleLowerCase()) : [...collections, trimmed];
}

/** One row of games on the library screen. `wrap` rows flow onto further lines instead of scrolling sideways. */
export interface Shelf {
  id: string;
  label: string;
  translate: boolean;
  games: GameDto[];
  wrap: boolean;
}

/**
 * The rows of the library screen, top to bottom: all games (every game at once, one under another; installed ones first, most played first),
 * favourites (only once a game is starred), recently played, not downloaded, then one row per genre and per collection.
 * Empty rows are left out.
 */
export function buildShelves(games: GameDto[], now = new Date()): Shelf[] {
  if (games.length === 0) return [];
  const order = ['favorites', 'recent', 'notInstalled'];
  const categories = buildCategories(games, now).filter((c) => !['all', 'installed'].includes(c.id) && c.count > 0);
  const fixed = order.flatMap((id) => categories.filter((c) => c.id === id));
  const rest = categories.filter((c) => !order.includes(c.id));
  const all: Shelf = {
    id: 'all',
    label: 'library.shelf.all',
    translate: true,
    games: [...filterGames(games, 'installed', now), ...games.filter((g) => !g.installed)],
    wrap: true,
  };
  return [
    all,
    ...[...fixed, ...rest].map((c) => ({
      id: c.id,
      label: c.label,
      translate: c.translate,
      games: filterGames(games, c.id, now),
      wrap: false,
    })),
  ];
}

/** The game the big panel starts on: the one played last, else the first installed one, else the first. */
export function featuredGame(games: GameDto[]): GameDto | null {
  const played = games
    .filter((g) => g.lastPlayedAt !== null)
    .sort((a, b) => new Date(b.lastPlayedAt!).getTime() - new Date(a.lastPlayedAt!).getTime());
  return played[0] ?? games.find((g) => g.installed) ?? games[0] ?? null;
}
