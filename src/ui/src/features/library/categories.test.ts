import { describe, expect, it } from 'vitest';
import type { GameDto } from '../../contracts/api';
import { buildCategories, buildShelves, featuredGame, filterGames, toggleCollection } from './categories';

const now = new Date('2026-12-05T12:00:00Z');

const game = (id: number, extra: Partial<GameDto> = {}): GameDto => ({
  id,
  title: `Game ${id}`,
  platform: 'steam',
  installed: true,
  playtimeMinutes: null,
  lastPlayedAt: null,
  accentColor: '#fff',
  coverUrl: null,
  heroUrl: null,
  logoUrl: null,
  favorite: false,
  hidden: false,
  collections: [],
  genres: [],
  ...extra,
});

const games = [
  game(1, { lastPlayedAt: '2026-12-04T20:00:00Z', favorite: true, collections: ['Co-op'] }),
  game(2, { platform: 'epic', lastPlayedAt: '2026-12-05T08:00:00Z', genres: ['rpg'] }),
  game(3, { platform: 'gog', lastPlayedAt: '2026-10-01T08:00:00Z', genres: ['rpg'], collections: ['Co-op', 'Arcade'] }),
  game(4, { installed: false }),
];

describe('library categories', () => {
  it('lists fixed categories, then collections that have games (never platforms)', () => {
    const ids = buildCategories(games, now).map((c) => `${c.id}=${c.count}`);
    expect(ids).toEqual([
      'all=4',
      'installed=3',
      'notInstalled=1',
      'recent=2',
      'favorites=1',
      'genre:rpg=2',
      'genre:other=2',
      'collection:Arcade=1',
      'collection:Co-op=2',
    ]);
  });

  it('hides "not installed" when every game is installed', () => {
    expect(buildCategories([game(1)], now).some((c) => c.id === 'notInstalled')).toBe(false);
  });

  it('filters each kind of category', () => {
    const ids = (category: string) => filterGames(games, category, now).map((g) => g.id);
    expect(ids('all')).toEqual([1, 2, 3, 4]);
    expect(ids('installed')).toEqual([1, 2, 3]);
    expect(ids('notInstalled')).toEqual([4]);
    expect(ids('recent')).toEqual([2, 1]); // newest first, older than two weeks left out
    expect(ids('favorites')).toEqual([1]);
    expect(ids('genre:rpg')).toEqual([2, 3]);
    expect(ids('genre:other')).toEqual([1, 4]);
    expect(ids('collection:Co-op')).toEqual([1, 3]);
  });

  it('toggles collection names without regard to case and ignores empty names', () => {
    expect(toggleCollection(['Co-op'], ' Weekend ')).toEqual(['Co-op', 'Weekend']);
    expect(toggleCollection(['Co-op', 'Weekend'], 'co-op')).toEqual(['Weekend']);
    expect(toggleCollection(['Co-op'], '  ')).toEqual(['Co-op']);
  });

  it('builds rows in a fixed order and leaves out empty ones', () => {
    const rows = buildShelves(games, now).map((s) => `${s.id}=${s.games.map((g) => g.id).join(",")}`);
    expect(rows).toEqual([
      'all=1,2,3,4',
      'favorites=1',
      'recent=2,1',
      'notInstalled=4',
      'genre:rpg=2,3',
      'genre:other=1,4',
      'collection:Arcade=3',
      'collection:Co-op=1,3',
    ]);
    expect(buildShelves(games, now)[0].label).toBe('library.shelf.all');
    expect(buildShelves([], now)).toEqual([]);
  });

  it('files a game with several categories under each of them', () => {
    const multi = [game(1, { genres: ['mmorpg', 'rpg', 'coop'] }), game(2, { genres: ['coop'] }), game(3)];
    const rows = Object.fromEntries(buildShelves(multi, now).map((s) => [s.id, s.games.map((g) => g.id)]));
    expect(rows['genre:mmorpg']).toEqual([1]);
    expect(rows['genre:rpg']).toEqual([1]);
    expect(rows['genre:coop']).toEqual([1, 2]);
    expect(rows['genre:other']).toEqual([3]);
  });

  it('has no row for games without a genre when no game has one', () => {
    const ids = buildShelves([game(1), game(2)], now).map((s) => s.id);
    expect(ids).toEqual(['all']);
  });

  it('features the game played last, else the first installed one', () => {
    expect(featuredGame(games)?.id).toBe(2);
    expect(featuredGame([game(7, { installed: false }), game(8)])?.id).toBe(8);
    expect(featuredGame([])).toBeNull();
  });
});

describe('ready-to-play order', () => {
  it('puts the most played game first, unknown playtime last, ties in library order', () => {
    const list = [
      game(1, { playtimeMinutes: 60 }),
      game(2, { playtimeMinutes: null }),
      game(3, { playtimeMinutes: 600 }),
      game(4, { playtimeMinutes: 60 }),
      game(5, { installed: false, playtimeMinutes: 9999 }),
    ];
    expect(filterGames(list, 'installed', now).map((g) => g.id)).toEqual([3, 1, 4, 2]);
    expect(buildShelves(list, now)[0].games.map((g) => g.id)).toEqual([3, 1, 4, 2, 5]);
  });
});
