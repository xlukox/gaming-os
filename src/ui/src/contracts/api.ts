// Contract between the UI and the host.
// Hand-written until the host exists; then this file is generated from the C# interfaces in Core
// (docs/PLAN.md 1.4) and must not be edited by hand.

/** Where a game comes from. 'manual' = a program the user picked on disk with "Add game". */
export type Platform = 'steam' | 'epic' | 'gog' | 'ubisoft' | 'ea' | 'battlenet' | 'rockstar' | 'xbox' | 'manual';

export interface GameDto {
  /**
   * Gaming OS's own id for the game, the same across restarts. It is not a Steam app id or any other
   * platform's id: never build platform addresses from it in the UI.
   */
  id: number;
  title: string;
  platform: Platform;
  installed: boolean; // false = owned on the platform but not downloaded (only platforms that can tell us)
  playtimeMinutes: number | null; // null = the platform does not provide it and we have not tracked any yet
  lastPlayedAt: string | null; // ISO 8601, null = never played or unknown
  accentColor: string;
  // Artwork addresses the UI can load directly; null when none was found (on disk or looked up by title).
  coverUrl: string | null; // portrait cover, 2:3
  heroUrl: string | null; // wide background image
  logoUrl: string | null; // game logo with transparent background
  favorite: boolean;
  collections: string[]; // names of the user's own collections this game is in, e.g. "With friends"
}

/** What Gaming OS can do with one platform on this PC, so the UI can say it plainly instead of showing empty data. */
export interface PlatformStatusDto {
  platform: Platform;
  detected: boolean; // the platform's client (or for 'manual', always) is found on this PC
  /** The platform has an official way to list owned games that are not installed. Today only Steam. */
  canListOwned: boolean;
  /** An account is linked, so owned games that are not installed are listed too. */
  linked: boolean;
  gameCount: number;
}

export interface NewsItemDto {
  title: string;
  url: string;
  publishedAt: string; // ISO 8601
}

/** Load in percent (0–100). gpu is null when Windows does not report it. */
export interface LoadDto {
  cpu: number;
  gpu: number | null;
  ram: number;
  ramUsedGb: number;
  ramTotalGb: number;
}

export type GpuVendor = 'nvidia' | 'amd' | 'intel' | 'other';

export interface HardwareInfoDto {
  cpuName: string;
  gpuName: string | null;
  gpuVendor: GpuVendor;
  driverVersion: string | null;
  driverDate: string | null; // YYYY-MM-DD
}

/** A program running in the background that Boost may close; path identifies it. */
export interface BackgroundAppDto {
  path: string;
  name: string;
  memoryMb: number;
}

export interface BoostStateDto {
  active: boolean; // a boost is applied and not reverted yet
  powerPlan: string; // name of the active Windows power plan
  highPerformance: boolean; // the active plan is "High performance"
  highPerformanceAvailable: boolean;
  closedApps: string[]; // names of programs the active boost closed
  apps: BackgroundAppDto[]; // programs that could be closed now, most memory first
}

export interface Api {
  'library.list': { params: void; result: GameDto[] };
  /** Starts the game. A game that is not installed opens the platform's own install page instead. */
  'library.launch': { params: { gameId: number }; result: void };
  /** One entry per supported platform, detected or not. */
  'library.platforms': { params: void; result: PlatformStatusDto[] };
  /**
   * The host opens its own file picker for a game's .exe and adds it as a 'manual' game. The UI never sends
   * a path, so it cannot make the host start an arbitrary program. null = the user cancelled.
   */
  'library.addGame': { params: void; result: GameDto | null };
  /** Removes a 'manual' game from the library (never deletes files). Other platforms' games cannot be removed. */
  'library.removeGame': { params: { gameId: number }; result: void };
  /**
   * The host opens its own picker for a picture (PNG, JPEG or WebP) and keeps a copy as the game's cover, shown
   * instead of any other. The UI sends only the game id. Returns the updated game; null = the user cancelled.
   */
  'library.pickCover': { params: { gameId: number }; result: GameDto | null };
  'library.setFavorite': { params: { gameId: number; favorite: boolean }; result: void };
  /** Replaces the game's collections. A collection exists while at least one game is in it. */
  'library.setCollections': { params: { gameId: number; collections: string[] }; result: void };
  /**
   * Links the user's Steam account with their own Steam Web API key (free at steamcommunity.com/dev/apikey).
   * The host finds the signed-in Steam account on this PC itself and keeps the key in Windows Credential Manager.
   * Fails when the key is rejected or nobody is signed in to Steam.
   */
  'library.linkSteam': { params: { apiKey: string }; result: PlatformStatusDto };
  /** Forgets the stored key; owned games that are not installed disappear from the library. */
  'library.unlinkSteam': { params: void; result: PlatformStatusDto };
  /** Latest official announcements for a game, newest first. Empty when offline or the platform has none. */
  'intel.news': { params: { gameId: number }; result: NewsItemDto[] };
  /** false = borderless window over the desktop work area (taskbar visible), true = whole monitor. */
  'window.setFullscreen': { params: { fullscreen: boolean }; result: void };
  'hardware.load': { params: void; result: LoadDto };
  'hardware.info': { params: void; result: HardwareInfoDto };
  /** Opens the GPU maker's official driver page in the default browser. */
  'hardware.openDriverPage': { params: void; result: void };
  'boost.state': { params: void; result: BoostStateDto };
  /** Applies only what the user confirmed; closeApps are paths from boost.state. Fails while a boost is active. */
  'boost.apply': { params: { highPerformance: boolean; closeApps: string[] }; result: BoostStateDto };
  /** Undoes the active boost: restores the power plan and starts the closed programs again. */
  'boost.revert': { params: void; result: BoostStateDto };
}

export interface Events {
  /** The list of games changed (a scan finished, a game was added or removed): call library.list again. */
  'library.changed': void;
}

type Args<M extends keyof Api> = Api[M]['params'] extends void ? [] : [Api[M]['params']];

export interface Bridge {
  call<M extends keyof Api>(method: M, ...args: Args<M>): Promise<Api[M]['result']>;
  /** Returns a function that removes the handler. */
  on<E extends keyof Events>(event: E, handler: (data: Events[E]) => void): () => void;
}
