import { describe, expect, it } from 'vitest';
import { BUTTON_STYLES, DEFAULT_BUTTON_STYLE, isButtonStyleId } from './buttons';
import { dicts } from './i18n';

describe('button styles', () => {
  it('knows its own styles and rejects removed ones', () => {
    expect(isButtonStyleId(DEFAULT_BUTTON_STYLE)).toBe(true);
    expect(isButtonStyleId('removed')).toBe(false);
    expect(isButtonStyleId(undefined)).toBe(false);
  });

  it('has a name and description in every language', () => {
    for (const dict of Object.values(dicts)) {
      for (const { id } of BUTTON_STYLES) {
        expect(dict[`appearance.buttonStyle.${id}`]).toBeTruthy();
        expect(dict[`appearance.buttonStyleDesc.${id}`]).toBeTruthy();
      }
    }
  });
});
