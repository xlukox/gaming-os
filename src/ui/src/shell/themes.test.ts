import { expect, test } from 'vitest';
import { dicts } from './i18n';
import { THEMES, THEME_LIST, cleanChoices, isThemeId, previewOf, variantOf } from './themes';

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

test('every special theme has three colour versions and classic themes have none', () => {
  for (const theme of THEME_LIST) {
    const variants = theme.variants;
    if (theme.kind === 'classic') {
      expect(variants).toBeUndefined();
      continue;
    }
    expect(variants).toHaveLength(3);
    expect(new Set(variants?.map((v) => v.id)).size).toBe(3);
    // The first version is the theme's own look.
    expect(variants?.[0]?.preview).toEqual(theme.preview);
  }
});

test('every colour version has a name in both languages', () => {
  for (const theme of THEME_LIST) {
    const variants = theme.variants ?? [];
    for (const { id } of variants) {
      for (const lang of ['sk', 'en'] as const) {
        expect(dicts[lang][`appearance.variant.${theme.id}.${id}`], `${lang} ${theme.id}/${id}`).toBeTruthy();
      }
    }
  }
});

test('the chosen version falls back to the default when it is missing or removed', () => {
  expect(variantOf('sakura', undefined)).toBe('pink');
  expect(variantOf('sakura', { sakura: 'green' })).toBe('green');
  expect(variantOf('sakura', { sakura: 'gone' })).toBe('pink');
  expect(variantOf('violet', { violet: 'green' })).toBe('');
  expect(previewOf('tactical', { tactical: 'red' })[1]).toBe('#e0463c');
});

test('saved choices keep only real versions of real themes', () => {
  expect(cleanChoices({ sakura: 'blue', neon: 'nope', violet: 'green', gone: 'x' })).toEqual({ sakura: 'blue' });
  expect(cleanChoices('junk')).toEqual({});
  expect(cleanChoices(null)).toEqual({});
});
