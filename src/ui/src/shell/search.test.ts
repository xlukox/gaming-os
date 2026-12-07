import { describe, expect, it } from 'vitest';
import { matchesQuery } from './search';

describe('matchesQuery', () => {
  it('ignores case and accents', () => {
    expect(matchesQuery('The Witcher 3: Wild Hunt', 'WITCHER')).toBe(true);
    expect(matchesQuery('Hráč Žiaľ', 'hrac zial')).toBe(true);
  });

  it('needs every word, in any order', () => {
    expect(matchesQuery('Red Dead Redemption 2', 'dead red')).toBe(true);
    expect(matchesQuery('Red Dead Redemption 2', 'dead blue')).toBe(false);
  });

  it('matches everything for an empty query', () => {
    expect(matchesQuery('Fallout 4', '  ')).toBe(true);
  });
});
