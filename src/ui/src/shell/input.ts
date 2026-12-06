export type Action = 'up' | 'down' | 'left' | 'right' | 'confirm' | 'back' | 'menu';

/** The part of a Gamepad we read. */
export interface PadState {
  buttons: readonly { pressed: boolean }[];
  axes: readonly number[];
}

// Standard gamepad mapping: 0 = A / Cross, 1 = B / Circle, 9 = Menu / Options, 12-15 = d-pad.
const BUTTONS: [number, Action][] = [
  [12, 'up'],
  [13, 'down'],
  [14, 'left'],
  [15, 'right'],
  [0, 'confirm'],
  [1, 'back'],
  [9, 'menu'],
];
const STICK_THRESHOLD = 0.5;
const DIRECTIONS = new Set<Action>(['up', 'down', 'left', 'right']);
export const REPEAT_DELAY_MS = 400;
export const REPEAT_EVERY_MS = 120;

/** Actions currently held on the pad (d-pad, left stick, A, B, Menu). */
export function heldActions(pad: PadState): Set<Action> {
  const held = new Set<Action>();
  for (const [index, action] of BUTTONS) if (pad.buttons[index]?.pressed) held.add(action);
  const [x = 0, y = 0] = pad.axes;
  if (x <= -STICK_THRESHOLD) held.add('left');
  if (x >= STICK_THRESHOLD) held.add('right');
  if (y <= -STICK_THRESHOLD) held.add('up');
  if (y >= STICK_THRESHOLD) held.add('down');
  return held;
}

/**
 * Actions to run this frame: a new press at once, a held direction again after a pause, then steadily.
 * `due` maps each held action to when it fires next and is kept between frames.
 */
export function firing(due: Map<Action, number>, current: Set<Action>, now: number): Action[] {
  for (const action of due.keys()) if (!current.has(action)) due.delete(action);
  const fire: Action[] = [];
  for (const action of current) {
    const next = due.get(action);
    if (next === undefined) {
      fire.push(action);
      due.set(action, DIRECTIONS.has(action) ? now + REPEAT_DELAY_MS : Infinity);
    } else if (now >= next) {
      fire.push(action);
      due.set(action, now + REPEAT_EVERY_MS);
    }
  }
  return fire;
}

/** Polls connected gamepads every frame and reports presses, repeating held directions. */
export function startGamepad(onAction: (action: Action) => void): () => void {
  const due = new Map<Action, number>();
  let frame = requestAnimationFrame(function poll(now) {
    const current = new Set<Action>();
    for (const pad of navigator.getGamepads()) if (pad) heldActions(pad).forEach((a) => current.add(a));
    firing(due, current, now).forEach(onAction);
    frame = requestAnimationFrame(poll);
  });
  return () => cancelAnimationFrame(frame);
}
