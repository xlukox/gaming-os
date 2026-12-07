import type { CSSProperties } from 'react';
import type { GameDto } from '../../contracts/api';

/** How many games Home shows in the column and the slideshow. */
export const HOME_GAME_COUNT = 10;

const time = (iso: string | null) => (iso ? Date.parse(iso) : -Infinity);

/**
 * Installed games first; within each group the most recently played, then by playtime, then by title.
 * Games that are not installed only fill the places left over.
 */
export function pickHomeGames(games: GameDto[], count = HOME_GAME_COUNT): GameDto[] {
  return [...games]
    .sort(
      (a, b) =>
        Number(b.installed) - Number(a.installed) ||
        time(b.lastPlayedAt) - time(a.lastPlayedAt) ||
        (b.playtimeMinutes ?? 0) - (a.playtimeMinutes ?? 0) ||
        a.title.localeCompare(b.title),
    )
    .slice(0, count);
}

/** Translation key and parameters for the playtime; null minutes = not measured yet. */
export function homePlaytime(minutes: number | null): [key: string, params?: Record<string, number>] {
  if (minutes === null) return ['home.noData'];
  if (minutes < 60) return ['home.minutes', { minutes }];
  return ['home.hours', { hours: Math.round(minutes / 60) }];
}

const MILESTONES_HOURS = [10, 25, 50, 100, 250, 500, 1000, 2500, 5000];

/** Percent of the way from the previous playtime milestone (10 h, 25 h, 50 h, 100 h…) to the next one. */
export function milestoneProgress(minutes: number): number {
  const hours = minutes / 60;
  const next = MILESTONES_HOURS.find((m) => hours < m);
  if (next === undefined) return 100;
  const prev = MILESTONES_HOURS[MILESTONES_HOURS.indexOf(next) - 1] ?? 0;
  return Math.round(((hours - prev) / (next - prev)) * 100);
}

const DAY = 86_400_000;

/** "Today", "Yesterday", "4 days ago", "2 weeks ago"… in the UI language, counted in calendar days. */
export function relativeDay(iso: string, lang: string, now = new Date()): string {
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const days = Math.max(0, Math.round((day(now) - day(new Date(iso))) / DAY));
  const [value, unit]: [number, Intl.RelativeTimeFormatUnit] =
    days < 7 ? [days, 'day'] : days < 30 ? [Math.floor(days / 7), 'week'] : days < 365 ? [Math.floor(days / 30), 'month'] : [Math.floor(days / 365), 'year'];
  const text = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' }).format(-value, unit);
  return text[0].toLocaleUpperCase(lang) + text.slice(1);
}

/** CSS variables that paint the neon placeholder art in the game's own colour. */
export function artColors(accent: string): CSSProperties {
  return {
    '--sky': `color-mix(in oklab, ${accent} 30%, #0a0820)`,
    '--glow': accent,
    '--hi': `color-mix(in oklab, ${accent} 45%, #fff)`,
  } as CSSProperties;
}

const SESSION_FULL_RING_MINUTES = 180;

/** Translation key and parameters for a session length: minutes below an hour, else hours with one decimal. */
export function sessionLength(minutes: number): [key: string, params: Record<string, number>] {
  if (minutes < 60) return ['home.minutes', { minutes }];
  return ['home.hours', { hours: Math.round(minutes / 6) / 10 }];
}

/** Percent of the ring a session fills; a three-hour session is a full circle. */
export function sessionProgress(minutes: number): number {
  return Math.min(100, Math.round((minutes / SESSION_FULL_RING_MINUTES) * 100));
}
