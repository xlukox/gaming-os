import { describe, expect, it } from 'vitest';
import type { GameDto } from '../../contracts/api';
import { applyOrder, swapGames } from './shelfOrder';

const game = (id: number) => ({ id }) as GameDto;
const ids = (games: GameDto[]) => games.map((g) => g.id);

describe('swapGames', () => {
  it('trades the first and the third game', () => {
    expect(swapGames([1, 2, 3, 4], 1, 3)).toEqual([3, 2, 1, 4]);
  });

  it('works whichever game is named first', () => {
    expect(swapGames([1, 2, 3, 4], 4, 2)).toEqual([1, 4, 3, 2]);
  });

  it('leaves the order alone for unknown or identical ids', () => {
    expect(swapGames([1, 2], 1, 9)).toEqual([1, 2]);
    expect(swapGames([1, 2], 2, 2)).toEqual([1, 2]);
  });
});

describe('applyOrder', () => {
  it('keeps the natural order without a saved order', () => {
    expect(ids(applyOrder([game(1), game(2)], undefined))).toEqual([1, 2]);
  });

  it('follows the saved order, drops removed games and appends new ones', () => {
    expect(ids(applyOrder([game(1), game(2), game(3), game(4)], [3, 9, 1]))).toEqual([3, 1, 2, 4]);
  });
});
