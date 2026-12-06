/** One colour version of a special theme. Non-default ones are painted in themes.css under [data-variant='<id>']. */
export interface ThemeVariant {
  id: string;
  /** Same meaning as Theme.preview; the first variant repeats the theme's own preview. */
  preview: [string, string, string];
}

/** The colour themes of the app. The look of each one lives in themes.css under [data-theme='<id>']. */
export interface Theme {
  id: string;
  kind: 'classic' | 'special';
  /** Animated or decorated scenery on top of the colours (only special themes have one). */
  fx?: 'snow' | 'petals' | 'sunset' | 'neon' | 'tactical';
  /** Preview colours for the picker: dark base, main colour, second colour. Must match themes.css. */
  preview: [string, string, string];
  /** Special themes only: three colour versions of the same scenery. The first one is the default look of the theme. */
  variants?: readonly [ThemeVariant, ThemeVariant, ThemeVariant];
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
    variants: [
      { id: 'redgreen', preview: ['#050f09', '#e0243f', '#1f9d55'] },
      { id: 'cinnamon', preview: ['#120a05', '#e0652f', '#8cc63f'] },
      { id: 'ice', preview: ['#050c16', '#8fc8ff', '#3d8bff'] },
    ],
  },
  {
    id: 'sakura',
    kind: 'special',
    fx: 'petals',
    preview: ['#14060e', '#ff7eb6', '#e0457b'],
    variants: [
      { id: 'pink', preview: ['#14060e', '#ff7eb6', '#e0457b'] },
      { id: 'green', preview: ['#06140c', '#6fe08f', '#2f9e5a'] },
      { id: 'blue', preview: ['#060d18', '#7eb6ff', '#4577e0'] },
    ],
  },
  {
    id: 'sunset',
    kind: 'special',
    fx: 'sunset',
    preview: ['#140712', '#ff9a3d', '#e8472f'],
    variants: [
      { id: 'orange', preview: ['#140712', '#ff9a3d', '#e8472f'] },
      { id: 'violet', preview: ['#0e0618', '#c77dff', '#d63a9a'] },
      { id: 'teal', preview: ['#04121a', '#2fd9c4', '#0e7aa8'] },
    ],
  },
  {
    id: 'neon',
    kind: 'special',
    fx: 'neon',
    preview: ['#050818', '#ff3fb4', '#00e5ff'],
    variants: [
      { id: 'pinkcyan', preview: ['#050818', '#ff3fb4', '#00e5ff'] },
      { id: 'orange', preview: ['#0a0612', '#ff8a1f', '#8a4dff'] },
      { id: 'lime', preview: ['#050a0c', '#a6ff2f', '#2f7bff'] },
    ],
  },
  {
    id: 'tactical',
    kind: 'special',
    fx: 'tactical',
    preview: ['#040805', '#4fd36a', '#1f6b3a'],
    variants: [
      { id: 'green', preview: ['#040805', '#4fd36a', '#1f6b3a'] },
      { id: 'red', preview: ['#0a0404', '#e0463c', '#8a1f1f'] },
      { id: 'yellow', preview: ['#0a0803', '#f0c93a', '#8a6a10'] },
    ],
  },
] as const satisfies readonly Theme[];

/** The same list typed as plain themes, for code that also reads optional fields such as variants. */
export const THEME_LIST: readonly (Theme & { id: ThemeId })[] = THEMES;

export type ThemeId = (typeof THEMES)[number]['id'];

export const DEFAULT_THEME: ThemeId = 'violet';

export function isThemeId(value: unknown): value is ThemeId {
  return THEMES.some((theme) => theme.id === value);
}

export function themeById(id: ThemeId): Theme {
  return THEMES.find((theme) => theme.id === id) ?? THEMES[0];
}

/** The colour version chosen for each theme, saved in the settings. */
export type VariantChoices = Partial<Record<ThemeId, string>>;

/** The chosen variant of a theme; a missing or removed choice falls back to the theme's default (its first variant). Classic themes have none (''). */
export function variantOf(id: ThemeId, choices: VariantChoices | undefined): string {
  const variants = themeById(id).variants;
  if (!variants) return '';
  const chosen = choices?.[id];
  return variants.find((variant) => variant.id === chosen)?.id ?? variants[0].id;
}

/** Preview colours of a theme in its chosen variant. */
export function previewOf(id: ThemeId, choices: VariantChoices | undefined): [string, string, string] {
  const theme = themeById(id);
  const chosen = variantOf(id, choices);
  return theme.variants?.find((variant) => variant.id === chosen)?.preview ?? theme.preview;
}

/** Drops choices for themes or variants that no longer exist (a damaged or old saved value). */
export function cleanChoices(value: unknown): VariantChoices {
  const clean: VariantChoices = {};
  if (typeof value !== 'object' || value === null) return clean;
  for (const theme of THEME_LIST) {
    const raw = (value as Record<string, unknown>)[theme.id];
    if (theme.variants?.some((variant) => variant.id === raw)) clean[theme.id] = raw as string;
  }
  return clean;
}
