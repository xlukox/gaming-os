/** One finished play session of a friend. */
export interface FriendActivity {
  name: string;
  game: string;
  /** Minutes the friend played in that session. */
  minutes: number;
  /** When the session ended, as minutes before "now" (dummy data uses this so it never goes stale). */
  endedMinutesAgo: number;
}

/** Shorter sessions are ignored: most likely the game was started by mistake. */
export const MIN_SESSION_MINUTES = 5;
export const FRIEND_FEED_COUNT = 5;

/** Placeholder until friends exist. Replace with real data when the friends module lands. */
export const dummyFriendActivity: FriendActivity[] = [
  { name: 'Marek', game: 'Cyberpunk 2077', minutes: 135, endedMinutesAgo: 12 },
  { name: 'Lucia', game: 'Hades', minutes: 48, endedMinutesAgo: 40 },
  { name: 'Peter', game: 'Counter-Strike 2', minutes: 2, endedMinutesAgo: 55 },
  { name: 'Tomáš', game: 'Elden Ring', minutes: 210, endedMinutesAgo: 95 },
  { name: 'Janka', game: 'Stardew Valley', minutes: 27, endedMinutesAgo: 180 },
  { name: 'Adam', game: 'Rocket League', minutes: 63, endedMinutesAgo: 320 },
  { name: 'Eva', game: 'Fallout 4', minutes: 5, endedMinutesAgo: 600 },
];

/** Newest sessions that lasted at least MIN_SESSION_MINUTES, newest first. */
export function friendFeed(items: FriendActivity[], count = FRIEND_FEED_COUNT): FriendActivity[] {
  return items
    .filter((a) => a.minutes >= MIN_SESSION_MINUTES)
    .sort((a, b) => a.endedMinutesAgo - b.endedMinutesAgo)
    .slice(0, count);
}
