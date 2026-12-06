/**
 * Animations the user can choose in Appearance. The chosen one plays on selected actions
 * (today: "Show more" in the library) through ActionAnimation.
 */
export interface AnimationDef {
  id: string;
}

export const ANIMATIONS = [
  { id: 'targetLock' },
  { id: 'fire' },
  { id: 'freeze' },
  { id: 'bullets' },
] as const satisfies readonly AnimationDef[];

export type AnimationId = (typeof ANIMATIONS)[number]['id'];

export const DEFAULT_ANIMATION: AnimationId = 'targetLock';

export function isAnimationId(value: unknown): value is AnimationId {
  return ANIMATIONS.some((animation) => animation.id === value);
}
