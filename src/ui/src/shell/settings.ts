import { useSyncExternalStore } from 'react';
import { bridge } from '../contracts/bridge';
import { DEFAULT_ANIMATION, isAnimationId, type AnimationId } from './animations';
import { DEFAULT_BUTTON_STYLE, isButtonStyleId, type ButtonStyleId } from './buttons';
import { dicts, translate, type Lang } from './i18n';
import { DEFAULT_THEME, cleanChoices, isThemeId, variantOf, type ThemeId, type VariantChoices } from './themes';

export interface Settings {
  lang: Lang;
  scale: 100 | 125 | 150; // UI size for monitor vs. TV distance
  fullscreen: boolean; // false = borderless window, the default
  theme: ThemeId; // colour theme, see themes.css
  animation: AnimationId; // animation played on selected actions, see animations.ts
  buttons: ButtonStyleId; // look of the main buttons, see buttons.css
  variants: VariantChoices; // colour version chosen for each special theme (missing = the theme's own colours)
}

// shortcut: kept in localStorage, move to the host's core_settings once the host exists.
const KEY = 'gamingos.settings';

// The last choice (theme, animation, ...) is restored on start; a damaged value falls back to defaults.
function loadSaved(): Partial<Settings> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return typeof saved === 'object' && saved !== null ? (saved as Partial<Settings>) : {};
  } catch {
    return {};
  }
}

let settings: Settings = {
  lang: 'sk',
  scale: 100,
  fullscreen: false,
  theme: DEFAULT_THEME,
  animation: DEFAULT_ANIMATION,
  buttons: DEFAULT_BUTTON_STYLE,
  variants: {},
  ...loadSaved(),
};
if (!isThemeId(settings.theme)) settings.theme = DEFAULT_THEME; // a removed theme in saved settings
if (!isAnimationId(settings.animation)) settings.animation = DEFAULT_ANIMATION;
if (!isButtonStyleId(settings.buttons)) settings.buttons = DEFAULT_BUTTON_STYLE;
settings.variants = cleanChoices(settings.variants);
const listeners = new Set<() => void>();
let appliedFullscreen = false; // the host always starts borderless

function apply() {
  document.documentElement.lang = settings.lang;
  document.documentElement.dataset.theme = settings.theme;
  document.documentElement.dataset.buttons = settings.buttons;
  document.documentElement.dataset.variant = variantOf(settings.theme, settings.variants);
  document.documentElement.style.setProperty('--scale', String(settings.scale / 100));
  if (settings.fullscreen !== appliedFullscreen) {
    appliedFullscreen = settings.fullscreen;
    void bridge.call('window.setFullscreen', { fullscreen: settings.fullscreen });
  }
}
apply();

export function updateSettings(patch: Partial<Settings>) {
  settings = { ...settings, ...patch };
  localStorage.setItem(KEY, JSON.stringify(settings));
  apply();
  listeners.forEach((listener) => listener());
}

export function useSettings() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => settings,
  );
}

export function useT() {
  const { lang } = useSettings();
  return (key: string, params?: Record<string, string | number>) => translate(dicts, lang, key, params);
}
