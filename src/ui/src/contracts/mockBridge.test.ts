import { describe, expect, it, vi } from 'vitest';
import { createMockBridge } from './mockBridge';

describe('mockBridge', () => {
  it('lists a crash diagnosis and adds a manual one on diagnose, newest first', async () => {
    const bridge = createMockBridge();
    expect((await bridge.call('doctor.list')).map((d) => d.findings[0].rule)).toEqual(['gpu-driver-crash']);
    const manual = await bridge.call('doctor.diagnose', { gameId: 2 });
    expect(manual).toMatchObject({ gameId: 2, trigger: 'manual', aiSummary: null });
    expect(manual.findings[0]).toEqual({ rule: 'smart-app-control', detail: null, fix: 'appControlPage' });
    expect((await bridge.call('doctor.list')).map((d) => d.id)).toEqual([manual.id, 1]);
  });

  it('gives play stats for the last 30 days and 12 weeks that start on a Monday', async () => {
    const stats = await createMockBridge().call('activity.stats');
    expect(stats.days).toHaveLength(30);
    expect(stats.weeks).toHaveLength(12);
    const today = new Date();
    expect(stats.days.at(-1)!.date).toBe(
      `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`,
    );
    expect(stats.weeks.every((w) => new Date(`${w.date}T12:00`).getDay() === 1)).toBe(true);
  });

  it('lists every platform and says only Steam can list owned games', async () => {
    const platforms = await createMockBridge().call('library.platforms');
    expect(platforms).toHaveLength(9);
    expect(platforms.filter((p) => p.canListOwned).map((p) => p.platform)).toEqual(['steam']);
  });

  it('adds and removes a manual game and announces the change', async () => {
    const bridge = createMockBridge();
    const onChanged = vi.fn();
    bridge.on('library.changed', onChanged);

    await expect(bridge.call('library.addGame', { title: 'x', genres: [] })).rejects.toThrow(); // nothing picked yet
    expect(await bridge.call('library.pickExe')).toMatchObject({ fileName: 'picked-game.exe', suggestedTitle: 'picked-game' });
    const added = await bridge.call('library.addGame', { title: ' My Game ', genres: ['puzzle'] });
    expect(added?.platform).toBe('manual');
    expect(added.title).toBe('My Game');
    expect(added.genres).toEqual(['puzzle']);
    expect((await bridge.call('library.list')).some((g) => g.id === added?.id)).toBe(true);

    await bridge.call('library.removeGame', { gameId: added!.id });
    expect((await bridge.call('library.list')).some((g) => g.id === added?.id)).toBe(false);
    expect(onChanged).toHaveBeenCalledTimes(2);
  });

  it('refuses to remove a game that comes from a platform', async () => {
    await expect(createMockBridge().call('library.removeGame', { gameId: 1 })).rejects.toThrow();
  });

  it('hides owned Steam games that are not installed after unlinking', async () => {
    const bridge = createMockBridge();
    const before = await bridge.call('library.list');
    const status = await bridge.call('library.unlinkSteam');
    const after = await bridge.call('library.list');
    expect(status.linked).toBe(false);
    expect(after.length).toBe(before.filter((g) => g.platform !== 'steam' || g.installed).length);
  });

  it('keeps favourites and collections', async () => {
    const bridge = createMockBridge();
    await bridge.call('library.setFavorite', { gameId: 2, favorite: true });
    await bridge.call('library.setCollections', { gameId: 2, collections: ['Co-op', 'Co-op'] });
    const game = (await bridge.call('library.list')).find((g) => g.id === 2);
    expect(game?.favorite).toBe(true);
    expect(game?.collections).toEqual(['Co-op']);
  });

  it('keeps favourites, added and removed games for the next start', async () => {
    const data = new Map<string, string>();
    const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };

    const first = createMockBridge(Promise.resolve(null), storage);
    await first.call('library.setFavorite', { gameId: 2, favorite: true });
    await first.call('library.setGenres', { gameId: 3, genres: ['puzzle', 'coop'] });
    await first.call('library.pickExe');
    const added = await first.call('library.addGame', { title: 'Mine', genres: [] });
    await first.call('library.removeGame', { gameId: 8 });

    const second = await createMockBridge(Promise.resolve(null), storage).call('library.list');
    expect(second.find((g) => g.id === 2)?.favorite).toBe(true);
    expect(second.find((g) => g.id === 3)?.genres).toEqual(['puzzle', 'coop']);
    expect(second.some((g) => g.id === added.id && g.title === 'Mine')).toBe(true);
    expect(second.some((g) => g.id === 8)).toBe(false);
  });

  it('hides any game and shows it again, for the next start too', async () => {
    const data = new Map<string, string>();
    const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
    const first = createMockBridge(Promise.resolve(null), storage);
    await first.call('library.setHidden', { gameId: 1, hidden: true });
    const second = createMockBridge(Promise.resolve(null), storage);
    expect((await second.call('library.list')).find((g) => g.id === 1)?.hidden).toBe(true);
    await second.call('library.setHidden', { gameId: 1, hidden: false });
    expect((await second.call('library.list')).find((g) => g.id === 1)?.hidden).toBe(false);
  });

  it('survives broken stored data', async () => {
    const storage = { getItem: () => '{not json', setItem: () => {} };
    expect(await createMockBridge(Promise.resolve(null), storage).call('library.list')).toHaveLength(10);
  });

  it("treats a picture picker outside the browser as cancelled", async () => {
    const bridge = createMockBridge();
    expect(await bridge.call("library.pickCover", { gameId: 2 })).toBeNull();
  });
});
