import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { GameDto } from '../../contracts/api';
import { useT } from '../../shell/settings';

/** Pointer movement (px) before a press turns into a drag, so ordinary clicks stay clicks. */
const DRAG_THRESHOLD = 8;
/** How close to a row edge (px) the dragged card must be for the row to scroll by itself. */
const EDGE = 70;
/** How long (ms) the dragged card must rest over another card before that card is marked as the swap partner. */
const DWELL = 110;

interface DragState {
  id: number;
  el: HTMLElement;
  pointerId: number;
  startX: number;
  startY: number;
  startScroll: number;
  x: number;
  dx: number;
  dy: number;
  active: boolean;
}

interface Props {
  games: GameDto[];
  /** Two games of this row traded places (drag and drop). */
  onSwap: (fromId: number, toId: number) => void;
  /** A game was dropped in a gap: it goes in front of beforeId, or to the end of the row when that is null. */
  onMove: (id: number, beforeId: number | null) => void;
  /** The inside of one card. */
  renderCard: (game: GameDto) => React.ReactNode;
  /** Cards flow onto further lines instead of scrolling sideways. Such a row has no drag-and-drop and no arrows. */
  wrap?: boolean;
}

/**
 * One horizontal row of cards. Cards can be picked up with the mouse and dropped on another card to trade places;
 * arrows at the edges scroll a row that is wider than the screen.
 */
export function ShelfRow({ games, onSwap, onMove, renderCard, wrap = false }: Props) {
  const t = useT();
  const rowRef = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);
  const [dragId, setDragId] = useState<number | null>(null);
  const [overId, setOverId] = useState<number | null>(null);
  /** The gap the dragged card would be inserted into: the marker sits at the given side of the card with that id. */
  const [gap, setGap] = useState<{ id: number; side: 'before' | 'after' } | null>(null);
  /** True while a just-dropped card glides home: the neighbours stay still (no hover lift) until it has settled. */
  const [calm, setCalm] = useState(false);
  const calmTimer = useRef(0);
  const drag = useRef<DragState | null>(null);
  const suppressClick = useRef(false);
  const frame = useRef(0);
  const candidate = useRef<number | null>(null);
  const dwellTimer = useRef(0);
  const settling = useRef(new Set<number>());
  const positions = useRef(new Map<number, { x: number; y: number }>());
  /** Where the order of the cards was last seen; cards only glide when this really changes (a swap). */
  const lastOrder = useRef('');
  /** Where a just-dropped card was let go, so its slide starts under the pointer. Used once, then forgotten. */
  const dropFrom = useRef<{ id: number; x: number; y: number } | null>(null);

  const updateArrows = useCallback(() => {
    const row = rowRef.current;
    if (!row) return;
    setCanLeft(row.scrollLeft > 2);
    setCanRight(row.scrollLeft + row.clientWidth < row.scrollWidth - 2);
  }, []);

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    updateArrows();
    const observer = new ResizeObserver(updateArrows);
    observer.observe(row);
    return () => observer.disconnect();
  }, [updateArrows, games.length]);

  // Cards that changed place slide to the new one instead of jumping (FLIP).
  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const next = new Map<number, { x: number; y: number }>();
    const order = games.map((game) => game.id).join(',');
    const reordered = lastOrder.current !== '' && order !== lastOrder.current;
    lastOrder.current = order;
    const dropped = dropFrom.current;
    dropFrom.current = null;
    // Measured against the row itself, so the page moving (a taller top panel, scrolling) never counts as cards moving.
    const rowBox = row.getBoundingClientRect();
    for (const el of row.querySelectorAll<HTMLElement>('[data-game-id]')) {
      const id = Number(el.dataset.gameId);
      const box = el.getBoundingClientRect();
      const now = { x: box.left - rowBox.left + row.scrollLeft, y: box.top - rowBox.top };
      // The card in the hand is shifted by the drag, so its remembered slot comes from its layout, not from its pixels.
      // Otherwise the drag offset would be counted twice when the slide back starts from the drop point.
      const held = drag.current?.active && drag.current.id === id;
      next.set(id, held ? { x: el.offsetLeft, y: el.offsetTop } : now);
      let before = positions.current.get(id);
      if (dropped && dropped.id === id) before = { x: dropped.x, y: dropped.y };
      // Only a real reorder moves cards; clicks, stars and panels re-render the row without ever sliding anything.
      if (reordered && before && (Math.abs(before.x - now.x) > 1 || Math.abs(before.y - now.y) > 1)) {
        // A card that was just dropped stays above the others while it glides into its slot.
        const raised = settling.current.delete(id);
        if (raised) el.style.zIndex = '5';
        const slide = el.animate(
          [
            { transform: `translate(${before.x - now.x}px, ${before.y - now.y}px)`, ...(raised && { scale: '1.07' }) },
            { transform: 'translate(0, 0)', ...(raised && { scale: '1' }) },
          ],
          { duration: 380, easing: 'cubic-bezier(0.22, 0.9, 0.25, 1)' },
        );
        if (raised) slide.onfinish = slide.oncancel = () => (el.style.zIndex = '');
      }
    }
    positions.current = next;
    settling.current.clear();
  });

  const scrollByPage = (direction: -1 | 1) => {
    const row = rowRef.current;
    if (row) row.scrollBy({ left: direction * row.clientWidth * 0.8, behavior: 'smooth' });
  };

  /** The card under the pointer. `inset` shrinks each card's hit area so the gaps and edges belong to nobody. */
  const cardAt = (x: number, exceptId: number, inset = 0): number | null => {
    const row = rowRef.current;
    if (!row) return null;
    for (const el of row.querySelectorAll<HTMLElement>('[data-game-id]')) {
      const id = Number(el.dataset.gameId);
      if (id === exceptId) continue;
      const rect = el.getBoundingClientRect();
      const margin = rect.width * inset;
      if (x >= rect.left + margin && x <= rect.right - margin) return id;
    }
    return null;
  };

  /** The gap under the pointer: the card to insert in front of (null = at the end of the row), or undefined outside the row. */
  const gapAt = (x: number, exceptId: number): { beforeId: number | null; mark: { id: number; side: 'before' | 'after' } | null } | undefined => {
    const row = rowRef.current;
    if (!row) return undefined;
    const box = row.getBoundingClientRect();
    if (x < box.left || x > box.right) return undefined;
    let last: number | null = null;
    for (const el of row.querySelectorAll<HTMLElement>('[data-game-id]')) {
      const id = Number(el.dataset.gameId);
      if (id === exceptId) continue;
      const rect = el.getBoundingClientRect();
      if (x < rect.left + rect.width / 2) return { beforeId: id, mark: { id, side: 'before' } };
      last = id;
    }
    return { beforeId: null, mark: last === null ? null : { id: last, side: 'after' } };
  };

  const clearTarget = () => {
    clearTimeout(dwellTimer.current);
    candidate.current = null;
    setOverId(null);
    setGap(null);
  };

  /** Marks a swap partner only after the dragged card rests on it, so cards it merely passes over stay calm. */
  const aim = (x: number, exceptId: number) => {
    const current = candidate.current;
    if (current !== null) {
      const el = rowRef.current?.querySelector<HTMLElement>(`[data-game-id="${current}"]`);
      const rect = el?.getBoundingClientRect();
      if (rect && x >= rect.left && x <= rect.right) return;
    }
    const next = cardAt(x, exceptId, 0.2);
    // Between two cards nothing is swapped: the card would be slotted in, which a marker shows right away.
    const mark = next === null ? (gapAt(x, exceptId)?.mark ?? null) : null;
    setGap((old) => (old?.id === mark?.id && old?.side === mark?.side ? old : mark));
    if (next === current) return;
    clearTimeout(dwellTimer.current);
    candidate.current = next;
    setOverId(null);
    if (next !== null) dwellTimer.current = window.setTimeout(() => setOverId(next), DWELL);
  };

  const place = (state: DragState) => {
    const row = rowRef.current;
    if (!row) return;
    const dx = state.x - state.startX + (row.scrollLeft - state.startScroll);
    state.dx = dx;
    state.el.style.transform = `translate(${dx}px, ${state.dy}px)`;
    aim(state.x, state.id);
  };

  const autoScroll = () => {
    const state = drag.current;
    const row = rowRef.current;
    if (!state?.active || !row) return;
    const rect = row.getBoundingClientRect();
    let speed = 0;
    if (state.x < rect.left + EDGE) speed = -Math.min(1, (rect.left + EDGE - state.x) / EDGE) * 14;
    else if (state.x > rect.right - EDGE) speed = Math.min(1, (state.x - (rect.right - EDGE)) / EDGE) * 14;
    if (speed !== 0) {
      row.scrollLeft += speed;
      place(state);
    }
    frame.current = requestAnimationFrame(autoScroll);
  };

  const finish = (commit: boolean) => {
    const state = drag.current;
    const row = rowRef.current;
    drag.current = null;
    cancelAnimationFrame(frame.current);
    clearTarget();
    if (row) row.style.scrollBehavior = '';
    if (!state) return;
    if (state.active) {
      suppressClick.current = true;
      setTimeout(() => (suppressClick.current = false), 60);
      const target = commit ? cardAt(state.x, state.id, 0.1) : null;
      const slot = commit && target === null ? gapAt(state.x, state.id) : undefined;
      state.el.style.transform = '';
      if (slot) {
        settling.current.add(state.id);
        dropFrom.current = { id: state.id, x: state.el.offsetLeft + state.dx, y: state.el.offsetTop };
        onMove(state.id, slot.beforeId);
      } else if (target !== null) {
        settling.current.add(state.id);
        // Start the slide from where the card was let go, not from its old slot.
        // The slot comes from the card's layout (transforms do not affect offsetLeft), the drag shift is added once.
        dropFrom.current = { id: state.id, x: state.el.offsetLeft + state.dx, y: state.el.offsetTop };
        onSwap(state.id, target);
      } else {
        state.el.style.zIndex = '5';
        const back = state.el.animate(
          [
            { transform: `translate(${state.dx}px, 0)`, scale: '1.07' },
            { transform: 'translate(0, 0)', scale: '1' },
          ],
          { duration: 320, easing: 'cubic-bezier(0.22, 0.9, 0.25, 1)' },
        );
        back.onfinish = back.oncancel = () => (state.el.style.zIndex = '');
      }
    }
    if (state.active) {
      setCalm(true);
      clearTimeout(calmTimer.current);
      calmTimer.current = window.setTimeout(() => setCalm(false), 450);
    }
    setDragId(null);
    setOverId(null);
  };

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>, id: number) => {
    // Touch keeps scrolling the row; stars and other buttons inside the card are not handles.
    if (wrap || event.button !== 0 || event.pointerType === 'touch') return;
    if ((event.target as HTMLElement).closest('.card-star')) return;
    drag.current = {
      id,
      el: event.currentTarget,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startScroll: rowRef.current?.scrollLeft ?? 0,
      x: event.clientX,
      dx: 0,
      dy: 0,
      active: false,
    };
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state || state.pointerId !== event.pointerId) return;
    state.x = event.clientX;
    if (!state.active) {
      if (Math.hypot(event.clientX - state.startX, event.clientY - state.startY) < DRAG_THRESHOLD) return;
      state.active = true;
      state.el.setPointerCapture(event.pointerId);
      // The row must follow the pointer exactly while dragging, without its usual easing.
      if (rowRef.current) rowRef.current.style.scrollBehavior = 'auto';
      setDragId(state.id);
      frame.current = requestAnimationFrame(autoScroll);
    }
    // The card only slides sideways: lifting it up or down would push it out of the row, where its top gets cut off.
    place(state);
  };

  return (
    <div className="shelf-body">
      <div ref={rowRef} className={['shelf-row', wrap && 'wrap', dragId !== null && 'is-dragging', calm && 'is-calm'].filter(Boolean).join(' ')} onScroll={updateArrows}>
        {games.map((item) => (
          <div
            key={item.id}
            data-game-id={item.id}
            className={['card', dragId === item.id && 'dragging', overId === item.id && 'drop-target',
              gap?.id === item.id && (gap.side === 'before' ? 'gap-before' : 'gap-after')]
              .filter(Boolean)
              .join(' ')}
            onPointerDown={(event) => onPointerDown(event, item.id)}
            onPointerMove={onPointerMove}
            onPointerUp={() => finish(true)}
            onPointerCancel={() => finish(false)}
            onClickCapture={(event) => {
              if (suppressClick.current) {
                event.preventDefault();
                event.stopPropagation();
              }
            }}
          >
            {renderCard(item)}
          </div>
        ))}
      </div>
      {!wrap && (
      <>
      <button
        type="button"
        tabIndex={-1}
        className={canLeft ? 'shelf-arrow left show' : 'shelf-arrow left'}
        aria-label={t('library.scrollLeft')}
        onClick={() => scrollByPage(-1)}
      >
        ‹
      </button>
      <button
        type="button"
        tabIndex={-1}
        className={canRight ? 'shelf-arrow right show' : 'shelf-arrow right'}
        aria-label={t('library.scrollRight')}
        onClick={() => scrollByPage(1)}
      >
        ›
      </button>
      </>
      )}
    </div>
  );
}
