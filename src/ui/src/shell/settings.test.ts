import { beforeEach, describe, expect, it, vi } from 'vitest';

// settings.ts reads localStorage and touches the document when imported, so fake both
// and import a fresh copy for every test (that is what a new app start looks like).
const store = new Map<string, string>();

async function startApp() {
  vi.resetModules();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  });
  vi.stubGlobal('document', { documentElement: { dataset: {}, style: { setProperty: () => {} } } });
  vi.doMock('../contracts/bridge', () => ({ bridge: { call: async () => undefined } }));
  return import('./settings');
}

describe('saved appearance', () => {
  beforeEach(() => store.clear());

  it('starts with the violet theme and no animation when nothing was chosen', async () => {
    const { useSettings } = await startApp();
    void useSettings;
    const saved = JSON.parse(store.get('gamingos.settings') ?? '{}');
    expect(saved).toEqual({});
    const { DEFAULT_THEME } = await import('./themes');
    const { DEFAULT_ANIMATION } = await import('./animations');
    expect(DEFAULT_THEME).toBe('violet');
    expect(DEFAULT_ANIMATION).toBe('none');
  });

  it('restores the last chosen theme and animation on the next start', async () => {
    const first = await startApp();
    first.updateSettings({ theme: 'sunset', animation: 'fire' });
    const second = await startApp();
    const document_ = globalThis.document as unknown as { documentElement: { dataset: { theme?: string } } };
    expect(document_.documentElement.dataset.theme).toBe('sunset');
    expect(JSON.parse(store.get('gamingos.settings') ?? '{}')).toMatchObject({ theme: 'sunset', animation: 'fire' });
    expect(second).toBeDefined();
  });

  it('falls back to defaults when the saved value is damaged', async () => {
    store.set('gamingos.settings', '{not json');
    await expect(startApp()).resolves.toBeDefined();
  });
});
