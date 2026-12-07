import { expect, test } from 'vitest';
import type { GameDto } from '../../contracts/api';
import { homePlaytime, milestoneProgress, pickHomeGames, relativeDay, sessionLength, sessionProgress } from './homeData';

const game = (id: number, title: string, lastPlayedAt: string | null, playtimeMinutes: number | null, installed = true): GameDto => ({
  id, title, lastPlayedAt, playtimeMinutes, installed,
  platform: 'steam', accentColor: '#fff', coverUrl: null, heroUrl: null, logoUrl: null,
  favorite: false, genres: [], hidden: false, collections: [],
});

test('puts the most recently played first, then the most played, at most ten', () => {
  const games = [
    game(1, 'Old', '2026-01-01T10:00:00Z', 9000),
    game(2, 'Never', null, null),
    game(3, 'Recent', '2026-12-04T20:00:00Z', 30),
    game(4, 'Long', null, 600),
    game(5, 'Alpha', null, null),
  ];
  expect(pickHomeGames(games).map((g) => g.id)).toEqual([3, 1, 4, 5, 2]);
  expect(pickHomeGames(games, 2).map((g) => g.id)).toEqual([3, 1]);
  const many = Array.from({ length: 25 }, (_, i) => game(i, `G${i}`, null, i));
  expect(pickHomeGames(many)).toHaveLength(10);
  expect(pickHomeGames(many)[0].id).toBe(24);
});

test('puts installed games first; not installed ones only fill the rest', () => {
  const games = [
    game(1, 'Owned, played a lot', '2026-12-04T20:00:00Z', 9000, false),
    game(2, 'Installed, never played', null, null),
    game(3, 'Installed, played', null, 60),
  ];
  expect(pickHomeGames(games).map((g) => g.id)).toEqual([3, 2, 1]);
  expect(pickHomeGames(games, 2).map((g) => g.id)).toEqual([3, 2]);
});

test('shows playtime in minutes, hours or as not measured', () => {
  expect(homePlaytime(null)).toEqual(['home.noData']);
  expect(homePlaytime(45)).toEqual(['home.minutes', { minutes: 45 }]);
  expect(homePlaytime(6123)).toEqual(['home.hours', { hours: 102 }]);
});

test('says how long ago in calendar days', () => {
  const now = new Date(2026, 11, 5, 9, 0);
  const at = (y: number, m: number, d: number, h = 12) => new Date(y, m, d, h).toISOString();
  expect(relativeDay(at(2026, 11, 5, 1), 'en', now)).toBe('Today');
  expect(relativeDay(at(2026, 11, 4, 23), 'en', now)).toBe('Yesterday');
  expect(relativeDay(at(2026, 11, 1), 'en', now)).toBe('4 days ago');
  expect(relativeDay(at(2026, 10, 20), 'en', now)).toBe('2 weeks ago');
  expect(relativeDay(at(2026, 8, 1), 'en', now)).toBe('3 months ago');
  expect(relativeDay(at(2024, 11, 1), 'en', now)).toBe('2 years ago');
  expect(relativeDay(at(2026, 11, 4), 'sk', now)).toBe('Včera');
});

test('milestoneProgress fills the ring towards the next playtime milestone', () => {
  expect(milestoneProgress(0)).toBe(0);
  expect(milestoneProgress(300)).toBe(50); // 5 h of 10 h
  expect(milestoneProgress(60 * 25)).toBe(0); // reached 25 h, starts towards 50 h
  expect(milestoneProgress(60 * 7500)).toBe(100);
});

test('shows a session length and how much of the ring it fills', () => {
  expect(sessionLength(45)).toEqual(['home.minutes', { minutes: 45 }]);
  expect(sessionLength(95)).toEqual(['home.hours', { hours: 1.6 }]);
  expect(sessionProgress(90)).toBe(50);
  expect(sessionProgress(600)).toBe(100);
});
