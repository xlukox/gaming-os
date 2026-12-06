/** The colour themes of the app. The look of each one lives in themes.css under [data-theme='<id>']. */
export interface Theme {
  id: string;
  kind: 'classic' | 'special';
  /** Animated or decorated scenery on top of the colours (only special themes have one). */
  fx?: 'snow' | 'petals' | 'sunset' | 'neon' | 'tactical';
  /** Preview colours for the picker: dark base, main colour, second colour. Must match themes.css. */
  preview: [string, string, string];
}

export const THEMES = [
  { id: 'violet', kind: 'classic', preview: ['#070616', '#9b6bff', '#4a52f5'] },
  { id: 'ocean', kind: 'classic', preview: ['#040a18', '#3d9bff', '#17b3e8'] },
  {
    id: 'emerald',
    kind: 'classic',
    preview: ['#04120e', '#2fe08a', '#0e9c8a'],
  },
  {
    id: 'crimson',
    kind: 'classic',
    preview: ['#12040a', '#ff4d5e', '#c4143c'],
  },
  { id: 'amber', kind: 'classic', preview: ['#100a02', '#ffb02e', '#c2410c'] },
  {
    id: 'christmas',
    kind: 'special',
    fx: 'snow',
    preview: ['#050f09', '#e0243f', '#1f9d55'],
  },
  {
    id: 'sakura',
    kind: 'special',
    fx: 'petals',
    preview: ['#14060e', '#ff7eb6', '#e0457b'],
  },
  {
    id: 'sunset',
    kind: 'special',
    fx: 'sunset',
    preview: ['#140712', '#ff9a3d', '#e8472f'],
  },
  {
    id: 'neon',
    kind: 'special',
    fx: 'neon',
    preview: ['#050818', '#ff3fb4', '#00e5ff'],
  },
  {
    id: 'tactical',
    kind: 'special',
    fx: 'tactical',
    preview: ['#040805', '#4fd36a', '#1f6b3a'],
  },
] as const satisfies readonly Theme[];

export type ThemeId = (typeof THEMES)[number]['id'];

export const DEFAULT_THEME: ThemeId = 'violet';

export function isThemeId(value: unknown): value is ThemeId {
  return THEMES.some((theme) => theme.id === value);
}

export function themeById(id: ThemeId): Theme {
  return THEMES.find((theme) => theme.id === id) ?? THEMES[0];
}
