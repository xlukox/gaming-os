import type { GameDto } from '../../contracts/api';

/** The order the user gave each shelf: shelf id -> game ids, first to last. */
export type ShelfOrders = Record<string, number[]>;

const KEY = 'gamingos.library.shelfOrder';

/** Games in the user's order. Games the order does not know (new ones) follow in their natural order. */
export function applyOrder(games: GameDto[], ids: number[] | undefined): GameDto[] {
  if (!ids?.length) return games;
  const byId = new Map(games.map((g) => [g.id, g]));
  const known = ids.flatMap((id) => byId.get(id) ?? []);
  const seen = new Set(known.map((g) => g.id));
  return [...known, ...games.filter((g) => !seen.has(g.id))];
}

/** The order after two games trade places. Unknown ids leave the order unchanged. */
export function swapGames(ids: number[], a: number, b: number): number[] {
  const i = ids.indexOf(a);
  const j = ids.indexOf(b);
  if (i < 0 || j < 0 || i === j) return ids;
  const next = [...ids];
  next[i] = b;
  next[j] = a;
  return next;
}

/** The order after one game is taken out and put in front of another (or at the end when beforeId is null). */
export function moveGame(ids: number[], id: number, beforeId: number | null): number[] {
  if (!ids.includes(id) || id === beforeId) return ids;
  if (beforeId !== null && !ids.includes(beforeId)) return ids;
  const rest = ids.filter((x) => x !== id);
  const at = beforeId === null ? rest.length : rest.indexOf(beforeId);
  const next = [...rest.slice(0, at), id, ...rest.slice(at)];
  return next.every((x, i) => x === ids[i]) ? ids : next;
}

export function loadOrders(): ShelfOrders {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (!parsed || typeof parsed !== 'object') return {};
    const result: ShelfOrders = {};
    for (const [shelf, ids] of Object.entries(parsed)) {
      if (Array.isArray(ids) && ids.every((id) => Number.isInteger(id))) result[shelf] = ids as number[];
    }
    return result;
  } catch {
    return {};
  }
}

export function saveOrders(orders: ShelfOrders): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(orders));
  } catch {
    // Order is a convenience; failing to remember it must not break the screen.
  }
}
