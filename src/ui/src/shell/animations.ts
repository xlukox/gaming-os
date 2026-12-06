/**
 * Animations the user can choose in Appearance. The chosen one plays on selected actions
 * (today: "Show more" in the library) through ActionAnimation.
 * 'none' turns animations off: the action happens at once.
 */
export interface AnimationDef {
  id: string;
}

export const ANIMATIONS = [
  { id: 'none' },
  { id: 'targetLock' },
  { id: 'fire' },
  { id: 'freeze' },
  { id: 'bullets' },
  { id: 'lightning' },
  { id: 'glitch' },
  { id: 'hologram' },
  { id: 'levelUp' },
  { id: 'slots' },
] as const satisfies readonly AnimationDef[];

export type AnimationId = (typeof ANIMATIONS)[number]['id'];

export const DEFAULT_ANIMATION: AnimationId = 'none';

export function isAnimationId(value: unknown): value is AnimationId {
  return ANIMATIONS.some((animation) => animation.id === value);
}
