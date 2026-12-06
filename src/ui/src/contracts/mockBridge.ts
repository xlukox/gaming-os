import type { ActivityStatsDto, BoostStateDto, Bridge, GameDto, Genre, HardwareInfoDto, LoadDto, Platform, PlatformStatusDto, StartupAppDto, StorageDto, TweakChangeDto } from './api';

type MockTitle = Pick<GameDto, 'id' | 'title' | 'platform' | 'installed' | 'playtimeMinutes' | 'accentColor'> &
  Partial<Pick<GameDto, 'lastPlayedAt' | 'favorite' | 'hidden' | 'collections' | 'genres'>>;

// Fictional titles on purpose: no real game names or artwork in the repository.
const titles: MockTitle[] = [
  { id: 1, title: 'Neon Drift', platform: 'steam', installed: true, playtimeMinutes: 2530, accentColor: '#2fe6de', genres: ['racing', 'coop'], lastPlayedAt: '2026-12-04T20:15:00Z', favorite: true, collections: ['With friends'] },
  { id: 2, title: 'Hollow Tides', platform: 'epic', installed: true, playtimeMinutes: null, accentColor: '#3d7bff', genres: ['rpg', 'adventure'] },
  { id: 3, title: 'Iron Orchard', platform: 'gog', installed: true, playtimeMinutes: 410, accentColor: '#9b5cff', genres: ['strategy'], lastPlayedAt: '2026-11-28T18:00:00Z' },
  { id: 4, title: 'Starfall Protocol', platform: 'steam', installed: false, playtimeMinutes: 6120, accentColor: '#ff5ca8', genres: ['shooter', 'coop'], collections: ['With friends'] },
  { id: 5, title: 'Paper Kingdoms', platform: 'gog', installed: true, playtimeMinutes: 95, accentColor: '#5cc8ff', genres: ['strategy'] },
  { id: 6, title: 'Deep Signal', platform: 'steam', installed: true, playtimeMinutes: 1280, accentColor: '#7a6bff', genres: ['horror', 'survival'], favorite: true },
  { id: 7, title: 'Ashen Circuit', platform: 'epic', installed: true, playtimeMinutes: null, accentColor: '#22d3a6' },
  { id: 8, title: 'Lantern Road', platform: 'manual', installed: true, playtimeMinutes: 30, accentColor: '#c05cff' },
  { id: 9, title: 'Velvet Heist', platform: 'rockstar', installed: true, playtimeMinutes: null, accentColor: '#ffb347' },
  { id: 10, title: 'Glass Frontier', platform: 'ubisoft', installed: true, playtimeMinutes: null, accentColor: '#47c1ff' },
];

const hardware: HardwareInfoDto = {
  cpuName: 'Example CPU 8-Core',
  gpuName: 'Example GPU 8 GB',
  gpuVendor: 'nvidia',
  driverVersion: '32.0.15.1234',
  driverDate: '2026-06-02', // old on purpose, so the update advice shows
};

// Boost state lives in memory, so apply and revert can be clicked through.
const backgroundApps = [
  { path: 'C:/Programs/Browser/browser.exe', name: 'Browser', memoryMb: 2140 },
  { path: 'C:/Programs/Chat/chat.exe', name: 'Chat', memoryMb: 610 },
  { path: 'C:/Programs/Music/music.exe', name: 'Music', memoryMb: 320 },
];
let boost: BoostStateDto = {
  active: false,
  powerPlan: 'Balanced',
  highPerformance: false,
  highPerformanceAvailable: true,
  closedApps: [],
  apps: backgroundApps,
};

const startupApps: StartupAppDto[] = [
  { id: 'run:Chat', name: 'Chat', enabled: true, locked: false },
  { id: 'run:Cloud Sync', name: 'Cloud Sync', enabled: true, locked: false },
  { id: 'folder:Music.lnk', name: 'Music', enabled: false, locked: false },
  { id: 'run:Audio Driver Tray', name: 'Audio Driver Tray', enabled: true, locked: true },
];
const history: TweakChangeDto[] = [];
const GB = 1024 ** 3;
const gameStorage: StorageDto = {
  drives: [
    { root: 'C:\\', label: 'System', totalBytes: 512 * GB, freeBytes: 61 * GB, gamesBytes: 48 * GB },
    { root: 'D:\\', label: 'Games', totalBytes: 2000 * GB, freeBytes: 870 * GB, gamesBytes: 1020 * GB },
  ],
  games: [
    { gameId: 4, bytes: 310 * GB, root: 'D:\\' },
    { gameId: 1, bytes: 182 * GB, root: 'D:\\' },
    { gameId: 6, bytes: 96 * GB, root: 'D:\\' },
    { gameId: 2, bytes: 48 * GB, root: 'C:\\' },
    { gameId: 3, bytes: 21 * GB, root: 'D:\\' },
  ],
};

function setStartup({ id, enabled }: { id: string; enabled: boolean }) {
  const app = startupApps.find((entry) => entry.id === id);
  if (!app || app.locked) throw new Error('This startup program cannot be changed.');
  const open = history.find((change) => change.subject === app.name && change.revertedAt === null);
  if (open) open.revertedAt = new Date().toISOString();
  else history.unshift({ id: history.length + 1, tweakId: 'startup-app', subject: app.name, appliedAt: new Date().toISOString(), revertedAt: null });
  app.enabled = enabled;
  return [...startupApps];
}

const wave =(base: number, spread: number) => Math.round(base + Math.sin(Date.now() / 3000 + base) * spread);
const load = (): LoadDto => ({ cpu: wave(30, 15), gpu: wave(55, 20), ram: wave(58, 4), ramUsedGb: 18.6, ramTotalGb: 32 });

function applyBoost({ highPerformance, closeApps }: { highPerformance: boolean; closeApps: string[] }) {
  boost = {
    ...boost,
    active: true,
    powerPlan: highPerformance ? 'High performance' : boost.powerPlan,
    highPerformance,
    closedApps: backgroundApps.filter((app) => closeApps.includes(app.path)).map((app) => app.name),
    apps: backgroundApps.filter((app) => !closeApps.includes(app.path)),
  };
  return boost;
}

const localDate = (day: Date) =>
  `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;

/** Made-up play history ending today; a few days without play so the chart has gaps and the streak is short. */
function mockStats(today = new Date()): ActivityStatsDto {
  const day = (back: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - back);
  const minutesOn = (back: number) => (back % 7 === 3 || back % 11 === 5 ? 0 : 20 + ((back * 37) % 140));
  const days = Array.from({ length: 30 }, (_, i) => ({ date: localDate(day(29 - i)), minutes: minutesOn(29 - i) }));
  const sinceMonday = (today.getDay() + 6) % 7;
  const weeks = Array.from({ length: 12 }, (_, i) => {
    const back = (11 - i) * 7 + sinceMonday;
    return { date: localDate(day(back)), minutes: 300 + ((i * 173) % 600) };
  });
  const sum = (count: number) => Array.from({ length: count }, (_, back) => minutesOn(back)).reduce((a, b) => a + b, 0);
  return {
    hasSessions: true,
    weekMinutes: sum(sinceMonday + 1),
    monthMinutes: sum(today.getDate()),
    days,
    weeks,
    topGames: [
      { gameId: 1, minutes: 1240 },
      { gameId: 6, minutes: 610 },
      { gameId: 3, minutes: 385 },
      { gameId: 5, minutes: 120 },
      { gameId: 8, minutes: 30 },
    ],
    currentStreak: 3,
    longestStreak: 9,
  };
}

const noSessions = (stats: ActivityStatsDto): ActivityStatsDto => ({
  hasSessions: false,
  weekMinutes: 0,
  monthMinutes: 0,
  days: stats.days.map((d) => ({ ...d, minutes: 0 })),
  weeks: stats.weeks.map((w) => ({ ...w, minutes: 0 })),
  topGames: [],
  currentStreak: 0,
  longestStreak: 0,
});

const allPlatforms: Platform[] = ['steam', 'epic', 'gog', 'ubisoft', 'ea', 'battlenet', 'rockstar', 'xbox', 'manual'];

const STORAGE_KEY = 'gamingos.mock.library';
const FIRST_ADDED_ID = 100;

interface SavedChanges {
  prefs: Record<number, Pick<GameDto, 'favorite' | 'hidden' | 'genres' | 'collections' | 'coverUrl'>>;
  added: GameDto[];
  removed: number[];
}

/** Your own games, written by scripts/dev-library-snapshot.ps1 for the dev preview. */
export interface DevSnapshot {
  createdAt: string;
  games: GameDto[];
  platforms: PlatformStatusDto[];
}

/**
 * Fresh mock state; exported for tests. With a snapshot the mock shows the developer's real games
 * (read-only: launching does nothing in a browser).
 */
export function createMockBridge(
  snapshot: Promise<DevSnapshot | null> = Promise.resolve(null),
  storage: Pick<Storage, 'getItem' | 'setItem'> | null = null,
): Bridge {
  // No artwork in the mock: the UI falls back to the generated visuals.
  const games: GameDto[] = titles.map((game) => ({
    lastPlayedAt: null,
    favorite: false,
    hidden: false,
    genres: [],
    collections: [],
    ...game,
    coverUrl: null,
    heroUrl: null,
    logoUrl: null,
  }));
  let steamLinked = true;
  let detected: Partial<Record<Platform, boolean>> | null = null;
  const ready = snapshot.then((real) => {
    if (!real) return;
    games.splice(0, games.length, ...real.games);
    detected = Object.fromEntries(real.platforms.map((p) => [p.platform, p.detected]));
    steamLinked = false; // the snapshot has installed games only
  }, () => {}).then(() => restore());
  let nextId = 100;
  let pickedExe: string | null = null;
  let pickedCover: string | null = null;
  const listeners = new Set<(data: void) => void>();
  const changed = () => listeners.forEach((listener) => listener(undefined));

  // What the user changed is kept in the browser's storage, so it is still there at the next start
  // (the real host keeps it in its database).
  const removed = new Set<number>();
  const save = () => {
    const changes: SavedChanges = {
      prefs: Object.fromEntries(
        games.map((g) => [g.id, { favorite: g.favorite, hidden: g.hidden, genres: g.genres, collections: g.collections, coverUrl: g.coverUrl?.startsWith('data:') ? g.coverUrl : null }]),
      ),
      added: games.filter((g) => g.platform === 'manual' && g.id >= FIRST_ADDED_ID),
      removed: [...removed],
    };
    try {
      storage?.setItem(STORAGE_KEY, JSON.stringify(changes));
    } catch {
      // storage full or blocked: the changes stay for this visit only
    }
  };
  function restore() {
    let saved: SavedChanges | null = null;
    try {
      saved = JSON.parse(storage?.getItem(STORAGE_KEY) ?? 'null') as SavedChanges | null;
    } catch {
      saved = null;
    }
    if (!saved) return;
    for (const id of saved.removed ?? []) removed.add(id);
    games.splice(0, games.length, ...games.filter((g) => !removed.has(g.id)));
    for (const added of saved.added ?? []) if (!games.some((g) => g.id === added.id)) games.push(added);
    for (const game of games) {
      const p = saved.prefs?.[game.id];
      if (p) Object.assign(game, { favorite: p.favorite, hidden: p.hidden ?? false, genres: p.genres ?? game.genres, collections: p.collections, coverUrl: p.coverUrl ?? game.coverUrl });
    }
    nextId = Math.max(nextId, ...games.map((g) => g.id + 1));
  }

  const find = (gameId: number) => {
    const game = games.find((g) => g.id === gameId);
    if (!game) throw new Error(`Unknown game ${gameId}.`);
    return game;
  };
  const status = (platform: Platform): PlatformStatusDto => ({
    platform,
    detected: platform === 'manual' || (detected ? !!detected[platform] : games.some((g) => g.platform === platform)),
    canListOwned: platform === 'steam',
    linked: platform === 'steam' && steamLinked,
    gameCount: games.filter((g) => g.platform === platform && (platform !== 'steam' || steamLinked || g.installed)).length,
  });

  type Params = { gameId: number; title: string; genres: Genre[] | null; favorite: boolean; hidden: boolean; collections: string[]; apiKey: string; withCover?: boolean; id: string; enabled: boolean; changeId: number } & Parameters<typeof applyBoost>[0];
  const handlers: Record<string, (params: Params) => unknown> = {
    'library.list': () => games.filter((g) => g.platform !== 'steam' || steamLinked || g.installed),
    'library.launch': () => undefined,
    'library.platforms': () => allPlatforms.map(status),
    // The browser's file picker stands in for the host's. A browser never reveals the folder, and a game added
    // here cannot be launched: only the Gaming OS window can start programs.
    'library.pickExe': async () => {
      const name = await pickProgramName();
      if (!name) return null;
      pickedExe = name;
      return { fileName: name, suggestedTitle: name.replace(/.exe$/i, ''), folder: '(browser preview)' };
    },
    'library.pickNewCover': async () => {
      pickedCover = (await pickPicture()) ?? pickedCover;
      return pickedCover;
    },
    'library.addGame': ({ title, genres, withCover }) => {
      if (!pickedExe) throw new Error('Pick a program first.');
      const picked = pickedExe;
      pickedExe = null;
      const cover = withCover ? pickedCover : null;
      pickedCover = null;
      const game: GameDto = {
        id: nextId++, title: title.trim() || picked.replace(/.exe$/i, ''), platform: 'manual', installed: true, playtimeMinutes: null, lastPlayedAt: null,
        accentColor: '#e05cff', coverUrl: cover, heroUrl: cover, logoUrl: null, favorite: false, hidden: false, genres: [...new Set(genres ?? [])].slice(0, 5), collections: [],
      };
      games.push(game);
      save();
      changed();
      return game;
    },
    'library.removeGame': ({ gameId }) => {
      if (find(gameId).platform !== 'manual') throw new Error('Only manually added games can be removed.');
      games.splice(games.findIndex((g) => g.id === gameId), 1);
      removed.add(gameId);
      save();
      changed();
    },
    // The browser's own file picker stands in for the host's; the picture stays in this page only.
    'library.pickCover': async ({ gameId }) => {
      const picture = await pickPicture();
      if (!picture) return null;
      find(gameId).coverUrl = picture;
      save();
      changed();
      return find(gameId);
    },
    'library.setGenres': ({ gameId, genres }) => {
      if (genres && genres.length > 5) throw new Error('A game can have at most 5 categories.');
      find(gameId).genres = genres ? [...new Set(genres)] : [];
      save();
    },
    'library.setHidden': ({ gameId, hidden }) => {
      find(gameId).hidden = hidden;
      save();
    },
    'library.setFavorite': ({ gameId, favorite }) => {
      find(gameId).favorite = favorite;
      save();
    },
    'library.setCollections': ({ gameId, collections }) => {
      find(gameId).collections = [...new Set(collections)];
      save();
    },
    'library.linkSteam': ({ apiKey }) => {
      if (!/^[0-9a-f]{32}$/i.test(apiKey.trim())) throw new Error('keyFormat');
      steamLinked = true;
      changed();
      return status('steam');
    },
    'library.unlinkSteam': () => {
      steamLinked = false;
      changed();
      return status('steam');
    },
    'hardware.load': () => load(),
    'hardware.info': () => hardware,
    'boost.state': () => boost,
    'boost.apply': (params) => applyBoost(params),
    'boost.revert': () => {
      boost = { ...boost, active: false, powerPlan: 'Balanced', highPerformance: false, closedApps: [], apps: backgroundApps };
      return boost;
    },
    'boost.startup': () => [...startupApps],
    'boost.setStartup': (params) => setStartup(params),
    'boost.history': () => history.map((change) => ({ ...change })),
    'boost.revertChange': ({ changeId }) => {
      const change = history.find((entry) => entry.id === changeId && entry.revertedAt === null);
      const app = startupApps.find((entry) => entry.name === change?.subject);
      if (app) setStartup({ id: app.id, enabled: !app.enabled });
      return history.map((entry) => ({ ...entry }));
    },
    'boost.storage': () => gameStorage,
    // The developer's real games have no recorded sessions in the browser, so the snapshot preview shows the empty state.
    'activity.stats': (): ActivityStatsDto =>
      detected ? noSessions(mockStats()) : mockStats(),
    // Every second game has news, so both states of the UI can be seen.
    // Made-up news would look real next to real games, so the snapshot preview shows none.
    'intel.news': ({ gameId }) =>
      !detected && gameId % 2 === 1
        ? [
            { title: 'Update 2.2: three new night tracks', url: 'https://example.com/news/1', publishedAt: '2026-11-21T10:00:00Z' },
            { title: 'Hotfix for crashes when loading the garage', url: 'https://example.com/news/2', publishedAt: '2026-11-12T16:30:00Z' },
            { title: 'Winter event: snow on every track', url: 'https://example.com/news/3', publishedAt: '2026-11-05T12:00:00Z' },
            { title: 'Controller remapping is here', url: 'https://example.com/news/4', publishedAt: '2026-10-28T09:15:00Z' },
            { title: 'Dev diary #7: how the rain works', url: 'https://example.com/news/5', publishedAt: '2026-10-14T18:45:00Z' },
          ]
        : [],
    // Only the snapshot preview of real games has no made-up text; the demo games get a sample.
    'intel.about': ({ gameId }) =>
      detected
        ? { releaseYear: null, description: null, storeUrl: null, newsUrl: null }
        : {
            releaseYear: 2015 + (gameId % 9),
            description:
              'A sample description of the game, shown only in the browser preview.\nA second paragraph, so the layout of a longer text can be seen.',
            storeUrl: 'https://store.steampowered.com/',
            newsUrl: 'https://store.steampowered.com/',
          },
    // The browser preview has no browser to open; the link is only shown there.
    'intel.openLink': () => undefined,
  };

  return {
    call: async (method: string, params?: Params) => {
      await ready;
      return handlers[method]?.(params as Params);
    },
    on: (event: string, handler: (data: void) => void) => {
      if (event !== 'library.changed') return () => {};
      listeners.add(handler);
      return () => listeners.delete(handler);
    },
  } as Bridge;
}

/** The file name of a program chosen in the browser; null when cancelled or outside a browser (tests pretend). */
function pickProgramName(): Promise<string | null> {
  if (typeof document === 'undefined') return Promise.resolve('picked-game.exe');
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.exe';
    input.addEventListener('cancel', () => resolve(null));
    input.addEventListener('change', () => resolve(input.files?.[0]?.name ?? null));
    input.click();
  });
}

/** A picture chosen in the browser, as a data address; null when cancelled or outside a browser (tests). */
function pickPicture(): Promise<string | null> {
  if (typeof document === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/webp';
    input.addEventListener('cancel', () => resolve(null));
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
    input.click();
  });
}

/** The snapshot file, when the developer created one. Only looked for in the dev server, never in a build. */
function loadSnapshot(): Promise<DevSnapshot | null> {
  if (!import.meta.env.DEV) return Promise.resolve(null);
  const files = import.meta.glob<DevSnapshot>('../../dev-data/library.json', { import: 'default' });
  const load = Object.values(files)[0];
  return load ? load() : Promise.resolve(null);
}

/** Stands in for the host so the UI runs in a plain browser (`npm run dev`). Favourites, added games and the like survive restarts. */
export const mockBridge = createMockBridge(loadSnapshot(), typeof localStorage === 'undefined' ? null : localStorage);
