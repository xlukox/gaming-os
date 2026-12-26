import { expect, test } from 'vitest';
import { firing, heldActions, REPEAT_DELAY_MS, REPEAT_EVERY_MS, type Action, type PadState } from './input';

function pad(pressed: number[] = [], axes: number[] = [0, 0]): PadState {
  return { buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i) })), axes };
}

test('maps d-pad, A, B and Menu', () => {
  expect([...heldActions(pad([12, 0]))]).toEqual(['up', 'confirm']);
  expect([...heldActions(pad([15, 1]))]).toEqual(['right', 'back']);
  expect([...heldActions(pad([9]))]).toEqual(['menu']);
});

test('the PlayStation / Xbox logo button is left to Windows', () => {
  expect(heldActions(pad([16])).size).toBe(0);
});

test('left stick counts only past the threshold', () => {
  expect(heldActions(pad([], [0.3, -0.4])).size).toBe(0);
  expect([...heldActions(pad([], [-0.9, 0.6]))]).toEqual(['left', 'down']);
});

test('a pad with fewer buttons or axes does not throw', () => {
  expect(heldActions({ buttons: [{ pressed: true }], axes: [] })).toEqual(new Set(['confirm']));
});

test('a new press fires once at once', () => {
  const due = new Map<Action, number>();
  expect(firing(due, new Set(['left']), 0)).toEqual(['left']);
  expect(firing(due, new Set(['left']), 16)).toEqual([]);
  expect(firing(due, new Set(['left', 'confirm']), 32)).toEqual(['confirm']);
});

test('a held direction repeats after a pause, then steadily', () => {
  const due = new Map<Action, number>();
  const down = new Set<Action>(['down']);
  firing(due, down, 0);
  expect(firing(due, down, REPEAT_DELAY_MS - 1)).toEqual([]);
  expect(firing(due, down, REPEAT_DELAY_MS)).toEqual(['down']);
  expect(firing(due, down, REPEAT_DELAY_MS + REPEAT_EVERY_MS - 1)).toEqual([]);
  expect(firing(due, down, REPEAT_DELAY_MS + REPEAT_EVERY_MS)).toEqual(['down']);
});

test('held buttons never repeat', () => {
  const due = new Map<Action, number>();
  const buttons = new Set<Action>(['confirm', 'back', 'menu']);
  firing(due, buttons, 0);
  expect(firing(due, buttons, 10_000)).toEqual([]);
});

test('releasing and pressing again fires again at once', () => {
  const due = new Map<Action, number>();
  firing(due, new Set(['up']), 0);
  expect(firing(due, new Set(), 16)).toEqual([]);
  expect(firing(due, new Set(['up']), 32)).toEqual(['up']);
});
