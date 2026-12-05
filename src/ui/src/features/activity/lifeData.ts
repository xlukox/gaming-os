import type { GameDto, GamePlayDto } from '../../contracts/api';

type Text = [key: string, params?: Record<string, number>];

/** "45 min", "3 h", "6 h 20 min"; from 100 hours on, minutes are noise: "2837 h". */
export function duration(minutes: number): Text {
  const hours = Math.floor(minutes / 60);
  if (hours === 0) return ['life.minutes', { minutes }];
  return minutes % 60 === 0 || hours >= 100 ? ['life.hours', { hours }] : ['life.hoursMinutes', { hours, minutes: minutes % 60 }];
}

/** "1 deň", "3 dni", "5 dní": the plural form the language needs. */
export function days(count: number, lang: string): Text {
  return [`life.days.${new Intl.PluralRules(lang).select(count)}`, { count }];
}

/** Lifetime playtime from the library (platform time where known, else our own sessions); null = nothing known. */
export function libraryMinutes(games: GameDto[]): number | null {
  const known = games.filter((game) => game.playtimeMinutes !== null);
  return known.length === 0 ? null : known.reduce((sum, game) => sum + game.playtimeMinutes!, 0);
}

export interface TopRow {
  gameId: number;
  game: GameDto | null; // null = no longer in the library
  minutes: number;
  share: number; // bar length in percent of the most played game
}

export function topRows(top: GamePlayDto[], games: GameDto[]): TopRow[] {
  const most = Math.max(1, ...top.map((entry) => entry.minutes));
  return top.map((entry) => ({
    gameId: entry.gameId,
    game: games.find((game) => game.id === entry.gameId) ?? null,
    minutes: entry.minutes,
    share: Math.round((entry.minutes / most) * 100),
  }));
}
