// Dummy data for the Home dashboard UI draft. Nothing here comes from the host yet:
// the real values arrive once the Library, Intel and stats modules expose them.

export type Text = { sk: string; en: string };

export interface HomeGame {
  id: string;
  title: string;
  tags: string[];
  platform: string;
  hours: number;
  achievements: { done: number; total: number };
  lastPlayed: Text;
  /** Three colours that paint the placeholder artwork: sky, glow, accent. */
  palette: [string, string, string];
  update: { version: string; ago: Text; notes: Text[] };
  /** Relative playtime of the last weeks, 0–1, drawn as the bar chart. */
  activity: number[];
  fpsGain: number;
}

export const homeGames: HomeGame[] = [
  {
    id: 'cyberpunk',
    title: 'Cyberpunk 2077',
    tags: ['RPG', 'Open World', 'Singleplayer'],
    platform: 'Steam',
    hours: 327,
    achievements: { done: 62, total: 91 },
    lastPlayed: { sk: 'Včera', en: 'Yesterday' },
    palette: ['#2a0f5c', '#ff2fb3', '#f5ea3c'],
    update: {
      version: '2.2',
      ago: { sk: 'Pred 3 dňami', en: '3 days ago' },
      notes: [
        { sk: 'Pridané nové questy a príbehové línie', en: 'New quests and story lines added' },
        { sk: 'Vylepšená AI nepriateľov a jazdný model', en: 'Improved enemy AI and driving model' },
        { sk: 'Nové vozidlá a možnosti úprav', en: 'New vehicles and customisation options' },
        { sk: 'Opravených vyše 150 chýb', en: 'Over 150 bugs fixed' },
      ],
    },
    activity: [0.2, 0.35, 0.25, 0.5, 0.3, 0.6, 0.45, 0.4, 0.7, 0.55, 0.85, 0.65, 1, 0.75],
    fpsGain: 23,
  },
  {
    id: 'baldurs-gate-3',
    title: "Baldur's Gate 3",
    tags: ['RPG', 'Ťahová', 'Co-op'],
    platform: 'Steam',
    hours: 214,
    achievements: { done: 38, total: 54 },
    lastPlayed: { sk: 'Pred 4 dňami', en: '4 days ago' },
    palette: ['#1d1a3a', '#8a5cff', '#e3b65b'],
    update: {
      version: 'Patch 8',
      ago: { sk: 'Pred týždňom', en: 'A week ago' },
      notes: [
        { sk: 'Nové podtriedy pre všetky povolania', en: 'New subclasses for every class' },
        { sk: 'Fotografický režim', en: 'Photo mode' },
        { sk: 'Plná podpora crossplay', en: 'Full crossplay support' },
      ],
    },
    activity: [0.6, 0.8, 1, 0.7, 0.5, 0.4, 0.3, 0.35, 0.2, 0.25, 0.3, 0.15, 0.1, 0.2],
    fpsGain: 12,
  },
  {
    id: 'elden-ring',
    title: 'Elden Ring',
    tags: ['Akčné RPG', 'Open World', 'Soulslike'],
    platform: 'Steam',
    hours: 168,
    achievements: { done: 29, total: 42 },
    lastPlayed: { sk: 'Pred 2 týždňami', en: '2 weeks ago' },
    palette: ['#1b1712', '#c99a3d', '#f3d98b'],
    update: {
      version: '1.16',
      ago: { sk: 'Pred mesiacom', en: 'A month ago' },
      notes: [
        { sk: 'Úprava vyváženia zbraní a kúziel', en: 'Weapon and spell balance changes' },
        { sk: 'Opravy stability v online režime', en: 'Online stability fixes' },
      ],
    },
    activity: [0.9, 1, 0.8, 0.6, 0.7, 0.4, 0.2, 0.1, 0.15, 0.05, 0.1, 0, 0.05, 0],
    fpsGain: 9,
  },
  {
    id: 'rdr2',
    title: 'RDR2',
    tags: ['Akčné', 'Open World', 'Western'],
    platform: 'Steam',
    hours: 96,
    achievements: { done: 21, total: 51 },
    lastPlayed: { sk: 'Pred mesiacom', en: 'A month ago' },
    palette: ['#2a0e0b', '#d2452f', '#f2b45a'],
    update: {
      version: '1.32',
      ago: { sk: 'Pred 2 mesiacmi', en: '2 months ago' },
      notes: [{ sk: 'Opravy výkonu pre DirectX 12', en: 'DirectX 12 performance fixes' }],
    },
    activity: [0.3, 0.5, 0.4, 0.2, 0.1, 0.1, 0, 0.05, 0, 0, 0.1, 0, 0, 0],
    fpsGain: 17,
  },
  {
    id: 'hogwarts-legacy',
    title: 'Hogwarts Legacy',
    tags: ['Akčné RPG', 'Open World', 'Fantasy'],
    platform: 'Steam',
    hours: 54,
    achievements: { done: 18, total: 46 },
    lastPlayed: { sk: 'Pred 3 mesiacmi', en: '3 months ago' },
    palette: ['#0f1736', '#4f6fe0', '#c8b6ff'],
    update: {
      version: '1.0.9',
      ago: { sk: 'Pred 3 mesiacmi', en: '3 months ago' },
      notes: [
        { sk: 'Nový obsah pre tvorbu postavy', en: 'New character creation content' },
        { sk: 'Podpora DLSS a FSR 3', en: 'DLSS and FSR 3 support' },
      ],
    },
    activity: [0.1, 0.2, 0.15, 0.3, 0.5, 0.4, 0.2, 0, 0, 0, 0, 0, 0, 0],
    fpsGain: 21,
  },
];

export const homeProfile = { name: 'PlayerOne', level: 42, unread: 1 };

export const homeSystem = {
  gauges: [
    { id: 'cpu', label: 'CPU', value: 34 },
    { id: 'gpu', label: 'GPU', value: 57 },
    { id: 'ram', label: 'RAM', value: 62 },
  ],
  /** Recent load, 0–1, drawn as the sparkline. */
  history: [0.55, 0.5, 0.62, 0.45, 0.4, 0.48, 0.35, 0.42, 0.3, 0.38, 0.52, 0.6, 0.48, 0.66, 0.58],
};
