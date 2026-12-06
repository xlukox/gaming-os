import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadSize, parseSize, saveSize } from './spotlightSize';

describe('spotlightSize', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    });
  });

  it('defaults to the full panel', () => {
    expect(parseSize(null)).toBe('full');
    expect(parseSize('garbage')).toBe('full');
    expect(loadSize()).toBe('full');
  });

  it('remembers compact and hidden', () => {
    saveSize('compact');
    expect(loadSize()).toBe('compact');
    saveSize('hidden');
    expect(loadSize()).toBe('hidden');
  });
});
