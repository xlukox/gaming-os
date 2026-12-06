import { describe, expect, it } from 'vitest';
import { ANIMATIONS, DEFAULT_ANIMATION, isAnimationId } from './animations';
import { dicts } from './i18n';

describe('animations', () => {
  it('knows its own animations and rejects removed ones', () => {
    expect(isAnimationId(DEFAULT_ANIMATION)).toBe(true);
    expect(isAnimationId('removed')).toBe(false);
    expect(isAnimationId(undefined)).toBe(false);
  });

  it('has a name and description in every language', () => {
    for (const dict of Object.values(dicts)) {
      for (const { id } of ANIMATIONS) {
        expect(dict[`appearance.animation.${id}`]).toBeTruthy();
        expect(dict[`appearance.animationDesc.${id}`]).toBeTruthy();
      }
    }
  });
});
