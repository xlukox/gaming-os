import { useEffect, useLayoutEffect, useState, type RefObject } from 'react';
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
  const root: ParentNode = scope ?? document;
  const origin = scope?.getBoundingClientRect() ?? { top: 0, left: 0, right: innerWidth, bottom: innerHeight };
  const boxes: Box[] = [];
  for (const selector of selectors) {
    for (const element of root.querySelectorAll(selector)) {
      const r = element.getBoundingClientRect();
      const visible =
        r.width > 0 &&
        r.height > 0 &&
        r.bottom > origin.top &&
        r.right > origin.left &&
        r.top < origin.bottom &&
        r.left < origin.right;
      if (!visible) continue;
      boxes.push({ top: r.top - origin.top, left: r.left - origin.left, width: r.width, height: r.height });
      break;
    }
  }
  return boxes;
}

/**
 * Measures the targets once, when the animation starts. The first target is scrolled fully into view first,
 * instantly: a smooth scroll would still be moving when the targets are measured.
 */
export function useTargetBoxes(selectors: string[], scope?: RefObject<HTMLElement | null>): Box[] {
  const [boxes, setBoxes] = useState<Box[]>([]);
  useLayoutEffect(() => {
    const container = scope?.current ?? null;
    if (!container)
      document
        .querySelector(selectors[0] ?? '')
        ?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    setBoxes(measure(selectors, container));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return boxes;
}

/** Calls `onDone` after `ms`, or almost at once when the system asks for reduced motion. */
export function useFinish(onDone: () => void, ms: number) {
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = setTimeout(onDone, reduced ? 120 : ms);
    return () => clearTimeout(timer);
  }, [onDone, ms]);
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
