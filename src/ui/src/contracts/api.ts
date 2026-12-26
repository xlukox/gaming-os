// Contract between the UI and the host.
// Hand-written until the host exists; then this file is generated from the C# interfaces in Core
// (docs/PLAN.md 1.4) and must not be edited by hand.

/** Where a game comes from. 'manual' = a program the user picked on disk with "Add game". */
export type Platform = 'steam' | 'epic' | 'gog' | 'ubisoft' | 'ea' | 'battlenet' | 'rockstar' | 'xbox' | 'manual';

/**
 * A category of a game. Found automatically (Steam's genre and category lists) or chosen by the user; a game without any is "other".
 * Shooter, MOBA, fighting, survival, horror and puzzle are not in Steam's public store answer, so only the user can add them.
 */
export type Genre =
  | 'action' | 'shooter' | 'rpg' | 'mmorpg' | 'moba' | 'coop' | 'adventure' | 'strategy' | 'simulation'
  | 'racing' | 'sports' | 'fighting' | 'survival' | 'horror' | 'puzzle' | 'casual' | 'indie';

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
  lastSessionMinutes?: number | null; // length of the latest session Gaming OS recorded; null/absent = none recorded
  accentColor: string;
  // Artwork addresses the UI can load directly; null when none was found (on disk or looked up by title).
  coverUrl: string | null; // portrait cover, 2:3
  heroUrl: string | null; // wide background image
  logoUrl: string | null; // game logo with transparent background
  favorite: boolean;
  hidden: boolean; // the user hid the game: not on the shelves, but listed under "Hidden games" so it can be shown again
  genres: Genre[]; // at most 5 (MAX_GENRES in categories.ts): the user's choice, else the automatic ones; empty = unknown
  collections: string[]; // names of the user's own collections this game is in, e.g. "With friends"
}

/** A program chosen in "Add game". The path stays in the host. */
export interface PickedExeDto {
  fileName: string;
  suggestedTitle: string;
  folder: string; // shown so the user can tell similar files apart; never sent back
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
  summary: string; // short plain-text excerpt of the announcement; empty when there is none
  body: NewsBlockDto[]; // the readable full text, in order; empty when there is none
}

/** A piece of an announcement: a heading, a paragraph, a list entry, or a picture (text is then its https address). */
export interface NewsBlockDto {
  kind: 'heading' | 'text' | 'item' | 'image';
  text: string;
}

/**
 * What the platform's store says about a game; each field is null when unknown (offline, not a Steam game, not released yet).
 * description is plain text, one paragraph per line. storeUrl and newsUrl are the game's pages on Steam.
 */
export interface GameAboutDto {
  releaseYear: number | null;
  description: string | null;
  storeUrl: string | null;
  newsUrl: string | null;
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

/** A program that starts with Windows for the current user. Only the user's own entries: changing the others needs admin rights. */
export interface StartupAppDto {
  id: string; // identifies the entry for boost.setStartup
  name: string;
  enabled: boolean;
  locked: boolean; // security software, a driver tool or anti-cheat: Gaming OS never turns it off
}

/** One change from the Boost journal. */
export interface TweakChangeDto {
  id: number;
  tweakId: string; // file name in rules/tweaks/ without .json
  subject: string | null; // what was changed, e.g. a program's name; null for the power plan
  appliedAt: string; // ISO 8601
  revertedAt: string | null; // null = still in effect
}

/** A disk with at least one installed game. Sizes in bytes. */
export interface GameDriveDto {
  root: string; // e.g. D:\ (as Windows writes it)
  label: string; // the disk's name in Windows, may be empty
  totalBytes: number;
  freeBytes: number;
  gamesBytes: number; // taken by the installed games on this disk
}

export interface GameSizeDto {
  gameId: number;
  bytes: number;
  root: string; // the disk it is on
}

/** Read only. games = the 10 largest installed games, largest first. */
export interface StorageDto {
  drives: GameDriveDto[];
  games: GameSizeDto[];
}

/** Minutes played in one period. date = the local day (YYYY-MM-DD), or for a week its Monday. */
export interface PlayTimeDto {
  date: string;
  minutes: number;
}

export interface GamePlayDto {
  gameId: number;
  minutes: number;
}

/** Play statistics from Gaming OS's own sessions only (not the platforms' lifetime playtime), in local time. */
export interface ActivityStatsDto {
  hasSessions: boolean; // at least one session was ever recorded
  weekMinutes: number; // since Monday 00:00
  monthMinutes: number; // since the 1st of this month
  days: PlayTimeDto[]; // the last 30 days including today, oldest first
  weeks: PlayTimeDto[]; // the last 12 weeks including this one, oldest first
  topGames: GamePlayDto[]; // most played in the last 30 days, at most 5, most first
  currentStreak: number; // days in a row with play, up to today (or yesterday while today has none yet)
  longestStreak: number; // longest run of days in a row with play, ever
}

/** Why a game crashed, froze or does not start (AI Game Doctor). Each id has its texts in the UI. */
export type DoctorRuleId =
  | 'gpu-driver-old' | 'gpu-driver-crash' | 'low-disk' | 'same-module' | 'hang'
  | 'smart-app-control' | 'missing-file' | 'bad-image' | 'controlled-folder' | 'verify-files';

/**
 * What a fix button does. Every fix only opens something; nothing is changed by itself.
 * 'driverPage' = hardware.openDriverPage; the rest go through doctor.openFix.
 */
export type DoctorFix = 'driverPage' | 'vcRuntime' | 'directX' | 'verifySteam' | 'appControlPage' | 'ransomwarePage';

/** crash = the game stopped with an error; hang = it froze; blocked = Windows (e.g. Smart App Control) refused a file;
 * missingFile = a file needed to start is missing; folderBlocked = Defender stopped the game writing to a protected folder. */
export type DoctorEventKind = 'crash' | 'hang' | 'blocked' | 'missingFile' | 'folderBlocked';

/** One Windows record about a game. File names only, never full paths. */
export interface DoctorEventDto {
  kind: DoctorEventKind;
  at: string; // ISO 8601
  program: string; // e.g. "game.exe"
  module: string | null; // the file the problem was in, or that was blocked or missing
  code: string | null; // Windows error code as 8 hex digits, e.g. "c0000005"
}

export interface DoctorFindingDto {
  rule: DoctorRuleId;
  detail: string | null; // shown as is inside the rule's text, e.g. a file name
  fix: DoctorFix | null; // null = the advice is only text
}

/** Everything the diagnosis looked at. Read only from this PC; nothing is sent anywhere. */
export interface DoctorEvidenceDto {
  events: DoctorEventDto[]; // newest first
  gpuName: string | null;
  driverVersion: string | null;
  driverDate: string | null; // YYYY-MM-DD
  freeGb: number | null; // free space on the game's drive
  smartAppControl: 'on' | 'evaluation' | 'off' | null;
  exeSigned: boolean | null; // the game's main program has a digital signature
  vcRuntime: boolean; // the 64-bit Visual C++ runtime is installed
}

export interface DiagnosisDto {
  id: number;
  gameId: number;
  createdAt: string; // ISO 8601
  trigger: 'crash' | 'manual'; // crash = found by itself after a crash or freeze
  findings: DoctorFindingDto[]; // most likely cause first; never empty
  evidence: DoctorEvidenceDto;
  aiSummary: string | null; // reserved for a later AI explanation; always null for now
}

export interface Api {
  'library.list': { params: void; result: GameDto[] };
  /** Starts the game. A game that is not installed opens the platform's own install page instead. */
  'library.launch': { params: { gameId: number }; result: void };
  /** One entry per supported platform, detected or not. */
  'library.platforms': { params: void; result: PlatformStatusDto[] };
  /**
   * Step 1 of "Add game": the host opens its own file picker for a program (.exe) and remembers the choice.
   * The UI never sends a path, so it cannot make the host start an arbitrary program. null = the user cancelled.
   */
  'library.pickExe': { params: void; result: PickedExeDto | null };
  /**
   * Step 2: adds the program from library.pickExe as a 'manual' game under this title (blank = the suggested
   * one) and categories (empty = found automatically when possible; at most 5). Fails when no program was picked.
   */
  'library.addGame': { params: { title: string; genres: Genre[]; withCover?: boolean }; result: GameDto };
  /**
   * Optional picture for the game being added: the host opens its own picker and keeps a copy until library.addGame
   * (called with withCover: true) makes it the game's cover. Returns the address of a preview; null = cancelled.
   */
  'library.pickNewCover': { params: void; result: string | null };
  /** Sets the game's categories (at most 5; empty = none); null goes back to the automatic ones. */
  'library.setGenres': { params: { gameId: number; genres: Genre[] | null }; result: void };
  /** Removes a 'manual' game from the library (never deletes files). Other platforms' games cannot be removed. */
  'library.removeGame': { params: { gameId: number }; result: void };
  /**
   * The host opens its own picker for a picture (PNG, JPEG or WebP) and keeps a copy as the game's cover, shown
   * instead of any other. The UI sends only the game id. Returns the updated game; null = the user cancelled.
   */
  'library.pickCover': { params: { gameId: number }; result: GameDto | null };
  /** Hides a game of any platform from the shelves, or shows it again. Nothing is deleted or uninstalled. */
  'library.setHidden': { params: { gameId: number; hidden: boolean }; result: void };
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
  /** The 5 latest official announcements for a game, newest first. Empty when offline or the platform has none. */
  'intel.news': { params: { gameId: number }; result: NewsItemDto[] };
  /**
   * Release year, full description and store links in the UI language ('sk' or 'en'). Steam games are found by id, other games
   * by an exact title match in the Steam store (only the title is sent). Empty fields when offline or nothing matched.
   */
  'intel.about': { params: { gameId: number; lang: string; title: string }; result: GameAboutDto };
  /** Opens a Steam page in the default browser. The host accepts only https links to Steam's own sites. */
  'intel.openLink': { params: { url: string }; result: void };
  /** false = borderless window over the desktop work area (taskbar visible), true = whole monitor. */
  'window.setFullscreen': { params: { fullscreen: boolean }; result: void };
  /** Minimizes the window to the taskbar; Gaming OS keeps running. */
  'window.minimize': { params: void; result: void };
  /** Quits Gaming OS. The UI asks the user to confirm first. */
  'window.close': { params: void; result: void };
  'hardware.load': { params: void; result: LoadDto };
  'hardware.info': { params: void; result: HardwareInfoDto };
  /** Opens the GPU maker's official driver page in the default browser. */
  'hardware.openDriverPage': { params: void; result: void };
  'boost.state': { params: void; result: BoostStateDto };
  /** Applies only what the user confirmed; closeApps are paths from boost.state. Fails when a chosen change is already in effect. */
  'boost.apply': { params: { highPerformance: boolean; closeApps: string[] }; result: BoostStateDto };
  /** Undoes the active boost: restores the power plan and starts the closed programs again. */
  'boost.revert': { params: void; result: BoostStateDto };
  'boost.startup': { params: void; result: StartupAppDto[] };
  /**
   * Turns a startup program off or on again the way Task Manager does: the program's own entry stays, only its
   * on/off mark changes, and the change is journaled. Fails for a locked entry or an id not in boost.startup.
   */
  'boost.setStartup': { params: { id: string; enabled: boolean }; result: StartupAppDto[] };
  /** The 30 latest changes, newest first. */
  'boost.history': { params: void; result: TweakChangeDto[] };
  /** Undoes one change that is still in effect. */
  'boost.revertChange': { params: { changeId: number }; result: TweakChangeDto[] };
  /** Disks with games and the largest games. The first call can take a few seconds (folders are measured). */
  'boost.storage': { params: void; result: StorageDto };
  'activity.stats': { params: void; result: ActivityStatsDto };
  /** Recent diagnoses, newest first, at most 20. */
  'doctor.list': { params: void; result: DiagnosisDto[] };
  /** Diagnoses a game now (e.g. it does not start): the last 24 hours of Windows records plus checks that need none. Stored too. */
  'doctor.diagnose': { params: { gameId: number }; result: DiagnosisDto };
  /** Opens the fix's official page, Windows Security, or Steam's "verify files" (Steam games only). Never changes anything itself. */
  'doctor.openFix': { params: { fix: Exclude<DoctorFix, 'driverPage'>; gameId: number }; result: void };
}

export interface Events {
  /** The list of games changed (a scan finished, a game was added or removed): call library.list again. */
  'library.changed': void;
  /** Doctor found and diagnosed a new crash or freeze: call doctor.list again. */
  'doctor.changed': void;
}

type Args<M extends keyof Api> = Api[M]['params'] extends void ? [] : [Api[M]['params']];

export interface Bridge {
  call<M extends keyof Api>(method: M, ...args: Args<M>): Promise<Api[M]['result']>;
  /** Returns a function that removes the handler. */
  on<E extends keyof Events>(event: E, handler: (data: Events[E]) => void): () => void;
}
