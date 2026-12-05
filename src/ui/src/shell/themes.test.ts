import { expect, test } from 'vitest';
import { dicts } from './i18n';
import { THEMES, isThemeId } from './themes';

test('there are five classic and five special themes with unique ids', () => {
  expect(THEMES.filter((t) => t.kind === 'classic')).toHaveLength(5);
  expect(THEMES.filter((t) => t.kind === 'special')).toHaveLength(5);
  expect(new Set(THEMES.map((t) => t.id)).size).toBe(THEMES.length);
});

test('only special themes have scenery', () => {
  for (const theme of THEMES) expect('fx' in theme).toBe(theme.kind === 'special');
});

test('every theme has a name and description in both languages', () => {
  for (const { id } of THEMES) {
    for (const lang of ['sk', 'en'] as const) {
      expect(dicts[lang][`appearance.theme.${id}`], `${lang} name of ${id}`).toBeTruthy();
      expect(dicts[lang][`appearance.themeDesc.${id}`], `${lang} description of ${id}`).toBeTruthy();
    }
  }
});

test('unknown theme ids are rejected', () => {
  expect(isThemeId('sakura')).toBe(true);
  expect(isThemeId('gone')).toBe(false);
  expect(isThemeId(undefined)).toBe(false);
});
