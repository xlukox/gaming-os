import type { Box } from './targets';

/** Targets at least this tall are cards: they get the whole machine, not just the reels. */
const CARD_MIN_HEIGHT = 110;

/** Whether a target is a card (a whole machine fits in it) rather than a button. */
export function isCard(box: Box) {
  return box.height >= CARD_MIN_HEIGHT;
}

/** The reel window: the whole target for a button, about half of it, centred, for a card. */
export function windowSize(box: Box) {
  return isCard(box) ? { width: box.width * 0.72, height: box.height * 0.5 } : { width: box.width, height: box.height };
}
