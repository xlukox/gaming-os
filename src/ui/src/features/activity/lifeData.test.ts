import { expect, test } from 'vitest';
import type { GameDto } from '../../contracts/api';
import { days, duration, libraryMinutes, topRows } from './lifeData';

const game = (id: number, playtimeMinutes: number | null) => ({ id, title: `Game ${id}`, playtimeMinutes }) as GameDto;

test('writes durations in hours and minutes', () => {
  expect(duration(0)).toEqual(['life.minutes', { minutes: 0 }]);
  expect(duration(45)).toEqual(['life.minutes', { minutes: 45 }]);
  expect(duration(180)).toEqual(['life.hours', { hours: 3 }]);
  expect(duration(380)).toEqual(['life.hoursMinutes', { hours: 6, minutes: 20 }]);
  expect(duration(170_269)).toEqual(['life.hours', { hours: 2837 }]);
});

test('picks the plural form of days for the language', () => {
  expect(days(1, 'sk')[0]).toBe('life.days.one');
  expect(days(3, 'sk')[0]).toBe('life.days.few');
  expect(days(5, 'sk')[0]).toBe('life.days.other');
  expect(days(0, 'en')[0]).toBe('life.days.other');
});

test('adds up the library playtime and says when none is known', () => {
  expect(libraryMinutes([game(1, 100), game(2, null), game(3, 20)])).toBe(120);
  expect(libraryMinutes([game(1, null)])).toBeNull();
  expect(libraryMinutes([])).toBeNull();
});

test('top games get their library entry and a bar relative to the most played', () => {
  const rows = topRows(
    [
      { gameId: 2, minutes: 200 },
      { gameId: 9, minutes: 50 },
    ],
    [game(1, 0), game(2, 0)],
  );
  expect(rows.map((row) => [row.game?.title ?? null, row.share])).toEqual([
    ['Game 2', 100],
    [null, 25],
  ]);
});
