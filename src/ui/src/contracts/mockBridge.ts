import type { BoostStateDto, Bridge, GameDto, HardwareInfoDto, LoadDto } from './api';

// Fictional titles on purpose: no real game names or artwork in the repository.
const titles: Omit<GameDto, 'coverUrl' | 'heroUrl' | 'logoUrl'>[] = [
  { id: 1, title: 'Neon Drift', platform: 'steam', installed: true, playtimeMinutes: 2530, accentColor: '#2fe6de' },
  { id: 2, title: 'Hollow Tides', platform: 'epic', installed: true, playtimeMinutes: null, accentColor: '#3d7bff' },
  { id: 3, title: 'Iron Orchard', platform: 'gog', installed: true, playtimeMinutes: 410, accentColor: '#9b5cff' },
  { id: 4, title: 'Starfall Protocol', platform: 'steam', installed: false, playtimeMinutes: 6120, accentColor: '#ff5ca8' },
  { id: 5, title: 'Paper Kingdoms', platform: 'gog', installed: true, playtimeMinutes: 95, accentColor: '#5cc8ff' },
  { id: 6, title: 'Deep Signal', platform: 'steam', installed: true, playtimeMinutes: 1280, accentColor: '#7a6bff' },
  { id: 7, title: 'Ashen Circuit', platform: 'epic', installed: false, playtimeMinutes: null, accentColor: '#22d3a6' },
  { id: 8, title: 'Lantern Road', platform: 'manual', installed: true, playtimeMinutes: 30, accentColor: '#c05cff' },
];
// No artwork in the mock: the UI falls back to the generated visuals.
const games: GameDto[] = titles.map((game) => ({ ...game, coverUrl: null, heroUrl: null, logoUrl: null }));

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

const wave = (base: number, spread: number) => Math.round(base + Math.sin(Date.now() / 3000 + base) * spread);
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

/** Stands in for the host so the UI runs in a plain browser (`npm run dev`). */
export const mockBridge = {
  call: async (method: string, params?: { gameId: number } & Parameters<typeof applyBoost>[0]) => {
    if (method === 'library.list') return games;
    if (method === 'hardware.load') return load();
    if (method === 'hardware.info') return hardware;
    if (method === 'boost.state') return boost;
    if (method === 'boost.apply' && params) return applyBoost(params);
    if (method === 'boost.revert') {
      boost = { ...boost, active: false, powerPlan: 'Balanced', highPerformance: false, closedApps: [], apps: backgroundApps };
      return boost;
    }
    // Every second game has news, so both states of the UI can be seen.
    if (method === 'intel.news' && params && params.gameId % 2 === 1) {
      return [
        { title: 'Update 2.2: three new night tracks', url: 'https://example.com/news/1', publishedAt: '2026-11-21T10:00:00Z' },
        { title: 'Hotfix for crashes when loading the garage', url: 'https://example.com/news/2', publishedAt: '2026-11-12T16:30:00Z' },
      ];
    }
    return method === 'intel.news' ? [] : undefined;
  },
  on: () => () => {},
} as Bridge;
