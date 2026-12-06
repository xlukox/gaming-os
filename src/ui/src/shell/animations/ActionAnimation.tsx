import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import type { AnimationId } from '../animations';
import { useSettings } from '../settings';
import { BULLETS_MS, BulletHoles } from './BulletHoles';
import { FIRE_MS, FireBurst } from './FireBurst';
import { FREEZE_MS, FreezeFrost } from './FreezeFrost';
import { GLITCH_MS, GlitchBurst } from './GlitchBurst';
import { HOLOGRAM_MS, HologramScan } from './HologramScan';
import { LEVEL_UP_MS, LevelUp } from './LevelUp';
import { LIGHTNING_MS, LightningStrike } from './LightningStrike';
import { SLOTS_MS, SlotMachine } from './SlotMachine';
import { FxSpeed } from './targets';
import { LOCK_MS, TargetLock } from './TargetLock';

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

type Playing = Exclude<AnimationId, 'none'>;

/**
 * How long each animation is drawn to last, and how long it actually may hold up the action, in ms.
 * Animations are played faster so that choosing one never makes the app feel slow. Busier scenes
 * (the shots, the level up) get a little more time so they stay readable.
 */
const TIMING: Record<Playing, { designed: number; actual: number }> = {
  targetLock: { designed: LOCK_MS, actual: 380 },
  fire: { designed: FIRE_MS, actual: 480 },
  freeze: { designed: FREEZE_MS, actual: 450 },
  bullets: { designed: BULLETS_MS, actual: 560 },
  lightning: { designed: LIGHTNING_MS, actual: 480 },
  glitch: { designed: GLITCH_MS, actual: 500 },
  hologram: { designed: HOLOGRAM_MS, actual: 420 },
  levelUp: { designed: LEVEL_UP_MS, actual: 620 },
  slots: { designed: SLOTS_MS, actual: 540 },
};

/** How many times faster than drawn the animation plays. */
export function speedOf(id: Playing): number {
  const { designed, actual } = TIMING[id];
  return designed / actual;
}

/**
 * Plays every CSS animation inside `root` at `speed`, including ones on elements added later
 * (the effects appear only once the targets are measured).
 */
function usePlaybackRate(root: RefObject<HTMLElement | null>, speed: number) {
  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    const apply = () => {
      for (const animation of element.getAnimations({ subtree: true }))
        if (animation.playbackRate !== speed) animation.playbackRate = speed;
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(element, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
    return () => observer.disconnect();
  }, [root, speed]);
}

/** With animations turned off, the action continues straight away. */
function NoAnimation({ onDone }: { onDone: () => void }) {
  useEffect(() => onDone(), [onDone]);
  return null;
}

function Effect({ id, targets, onDone, scope }: { id: Playing } & Omit<ActionAnimationProps, 'animation'>) {
  const props = { selectors: targets, onDone, scope };
  switch (id) {
    case 'targetLock':
      return <TargetLock {...props} />;
    case 'fire':
      return <FireBurst {...props} />;
    case 'freeze':
      return <FreezeFrost {...props} />;
    case 'bullets':
      return <BulletHoles {...props} />;
    case 'lightning':
      return <LightningStrike {...props} />;
    case 'glitch':
      return <GlitchBurst {...props} />;
    case 'hologram':
      return <HologramScan {...props} />;
    case 'levelUp':
      return <LevelUp {...props} />;
    case 'slots':
      return <SlotMachine {...props} />;
  }
}

function SpedUp({ id, ...rest }: { id: Playing } & Omit<ActionAnimationProps, 'animation'>) {
  const root = useRef<HTMLDivElement>(null);
  const speed = speedOf(id);
  usePlaybackRate(root, speed);
  return (
    // `display: contents` keeps the wrapper out of the layout; it only lets us reach the animations inside.
    <div ref={root} style={{ display: 'contents' }}>
      <FxSpeed.Provider value={speed}>
        <Effect id={id} {...rest} />
      </FxSpeed.Provider>
    </div>
  );
}

/** Plays the animation the user chose in Appearance on the given targets, or none at all. */
export function ActionAnimation({ animation, ...rest }: ActionAnimationProps) {
  const settings = useSettings();
  const id = animation ?? settings.animation;
  if (id === 'none') return <NoAnimation onDone={rest.onDone} />;
  return <SpedUp id={id} {...rest} />;
}
