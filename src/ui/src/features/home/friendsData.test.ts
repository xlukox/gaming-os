import { expect, test } from 'vitest';
import { friendFeed, type FriendActivity } from './friendsData';

const item = (name: string, minutes: number, endedMinutesAgo: number): FriendActivity => ({
  name,
  game: 'G',
  minutes,
  endedMinutesAgo,
});

test('ignores sessions shorter than 5 minutes but keeps exactly 5', () => {
  const feed = friendFeed([item('a', 4, 1), item('b', 5, 2)]);
  expect(feed.map((f) => f.name)).toEqual(['b']);
});

test('newest first and capped at five', () => {
  const items = ['a', 'b', 'c', 'd', 'e', 'f'].map((n, i) => item(n, 30, 60 - i * 10));
  expect(friendFeed(items).map((f) => f.name)).toEqual(['f', 'e', 'd', 'c', 'b']);
});
