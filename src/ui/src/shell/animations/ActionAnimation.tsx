import type { RefObject } from 'react';
import type { AnimationId } from '../animations';
import { useSettings } from '../settings';
import { BulletHoles } from './BulletHoles';
import { FireBurst } from './FireBurst';
import { FreezeFrost } from './FreezeFrost';
import { TargetLock } from './TargetLock';

export interface ActionAnimationProps {
  /** CSS selectors of the elements the animation focuses on. */
  targets: string[];
  /** Called when the animation has finished; the action continues from here. */
  onDone: () => void;
  /** Play inside this element (a preview) instead of over the whole screen. */
  scope?: RefObject<HTMLElement | null>;
  /** Play this animation instead of the one chosen in Appearance (used by the preview). */
  animation?: AnimationId;
}

/** Plays the animation the user chose in Appearance on the given targets. */
export function ActionAnimation({ targets, onDone, scope, animation }: ActionAnimationProps) {
  const settings = useSettings();
  const id = animation ?? settings.animation;
  switch (id) {
    case 'targetLock':
      return <TargetLock selectors={targets} onDone={onDone} scope={scope} />;
    case 'fire':
      return <FireBurst selectors={targets} onDone={onDone} scope={scope} />;
    case 'freeze':
      return <FreezeFrost selectors={targets} onDone={onDone} scope={scope} />;
    case 'bullets':
      return <BulletHoles selectors={targets} onDone={onDone} scope={scope} />;
  }
}
