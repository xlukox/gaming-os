import { createContext, useContext, useEffect, useLayoutEffect, useState, type RefObject } from 'react';
import './fx.css';

/** Where one target sits, relative to the screen or to the preview box. */
export interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

/** What every action animation receives. */
export interface EffectProps {
  /** CSS selectors of the elements the animation plays on. */
  selectors: string[];
  /** Called once the animation has finished. */
  onDone: () => void;
  /** Play inside this element (a preview) instead of over the whole screen. */
  scope?: RefObject<HTMLElement | null>;
}

/**
 * Position of the first visible element for each selector (a game can sit in several shelves; one is enough).
 * Measured against the screen, or against `scope` when the animation plays inside a preview box.
 */
export function measure(selectors: string[], scope: HTMLElement | null): Box[] {
  return findTargets(selectors, scope).map((target) => target.box);
}

/** One target: the element itself and where it sits. */
export interface Target {
  element: HTMLElement;
  box: Box;
}

/** Like `measure`, but also gives the elements, for animations that change the target itself. */
export function findTargets(selectors: string[], scope: HTMLElement | null): Target[] {
  const root: ParentNode = scope ?? document;
  const origin = scope?.getBoundingClientRect() ?? { top: 0, left: 0, right: innerWidth, bottom: innerHeight };
  const targets: Target[] = [];
  for (const selector of selectors) {
    for (const element of root.querySelectorAll<HTMLElement>(selector)) {
      const r = element.getBoundingClientRect();
      const visible =
        r.width > 0 &&
        r.height > 0 &&
        r.bottom > origin.top &&
        r.right > origin.left &&
        r.top < origin.bottom &&
        r.left < origin.right;
      if (!visible) continue;
      targets.push({
        element,
        box: { top: r.top - origin.top, left: r.left - origin.left, width: r.width, height: r.height },
      });
      break;
    }
  }
  return targets;
}

/**
 * Measures the targets once, when the animation starts. The first target is scrolled fully into view first,
 * instantly: a smooth scroll would still be moving when the targets are measured.
 */
export function useTargetBoxes(selectors: string[], scope?: RefObject<HTMLElement | null>): Box[] {
  return useTargets(selectors, scope).map((target) => target.box);
}

/** Like `useTargetBoxes`, but also gives the elements. */
export function useTargets(selectors: string[], scope?: RefObject<HTMLElement | null>): Target[] {
  const [targets, setTargets] = useState<Target[]>([]);
  useLayoutEffect(() => {
    if (scope) {
      // A preview box's ref is attached only after this effect runs on its first render: measure a frame later.
      if (scope.current) setTargets(findTargets(selectors, scope.current));
      else {
        const frame = requestAnimationFrame(() => setTargets(findTargets(selectors, scope.current)));
        return () => cancelAnimationFrame(frame);
      }
      return;
    }
    document
      .querySelector(selectors[0] ?? '')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    setTargets(findTargets(selectors, null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return targets;
}

/**
 * How much faster than designed an animation plays (2 = twice as fast). ActionAnimation sets it so every
 * animation is over quickly; timers inside the animations divide their delays by it.
 */
export const FxSpeed = createContext(1);

/** Calls `onDone` after `ms` (as designed, before speeding up), or almost at once for reduced motion. */
export function useFinish(onDone: () => void, ms: number) {
  const speed = useContext(FxSpeed);
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = setTimeout(onDone, reduced ? 120 : ms / speed);
    return () => clearTimeout(timer);
  }, [onDone, ms, speed]);
}

/** Class names of the layer: over the whole screen, or `contained` inside a preview box. */
export function layerClass(name: string, scope?: RefObject<HTMLElement | null>) {
  return scope ? `fx-layer ${name} contained` : `fx-layer ${name}`;
}

/** A repeatable pseudo-random number in [0, 1) so flames and sparks look scattered but never jump between renders. */
export function scatter(seed: number) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}
