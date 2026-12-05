import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { GameDto } from '../../contracts/api';
import { useT } from '../../shell/settings';

/** Pointer movement (px) before a press turns into a drag, so ordinary clicks stay clicks. */
const DRAG_THRESHOLD = 8;
/** How close to a row edge (px) the dragged card must be for the row to scroll by itself. */
const EDGE = 70;
const MAX_LIFT = 10;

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
  /** The inside of one card. */
  renderCard: (game: GameDto) => React.ReactNode;
}

/**
 * One horizontal row of cards. Cards can be picked up with the mouse and dropped on another card to trade places;
 * arrows at the edges scroll a row that is wider than the screen.
 */
export function ShelfRow({ games, onSwap, renderCard }: Props) {
  const t = useT();
  const rowRef = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);
  const [dragId, setDragId] = useState<number | null>(null);
  const [overId, setOverId] = useState<number | null>(null);
  const drag = useRef<DragState | null>(null);
  const suppressClick = useRef(false);
  const frame = useRef(0);
  const positions = useRef(new Map<number, { x: number; y: number }>());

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
    for (const el of row.querySelectorAll<HTMLElement>('[data-game-id]')) {
      const id = Number(el.dataset.gameId);
      const now = { x: el.offsetLeft, y: el.offsetTop };
      next.set(id, now);
      const before = positions.current.get(id);
      if (before && (Math.abs(before.x - now.x) > 1 || Math.abs(before.y - now.y) > 1)) {
        el.animate(
          [{ transform: `translate(${before.x - now.x}px, ${before.y - now.y}px)` }, { transform: 'translate(0, 0)' }],
          { duration: 320, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
        );
      }
    }
    positions.current = next;
  });

  const scrollByPage = (direction: -1 | 1) => {
    const row = rowRef.current;
    if (row) row.scrollBy({ left: direction * row.clientWidth * 0.8, behavior: 'smooth' });
  };

  const cardAt = (x: number, exceptId: number): number | null => {
    const row = rowRef.current;
    if (!row) return null;
    for (const el of row.querySelectorAll<HTMLElement>('[data-game-id]')) {
      const id = Number(el.dataset.gameId);
      if (id === exceptId) continue;
      const rect = el.getBoundingClientRect();
      if (x >= rect.left && x <= rect.right) return id;
    }
    return null;
  };

  const place = (state: DragState) => {
    const row = rowRef.current;
    if (!row) return;
    const dx = state.x - state.startX + (row.scrollLeft - state.startScroll);
    state.dx = dx;
    state.el.style.transform = `translate(${dx}px, ${state.dy}px) scale(1.06)`;
    setOverId(cardAt(state.x, state.id));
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
    if (row) row.style.scrollBehavior = '';
    if (!state) return;
    if (state.active) {
      suppressClick.current = true;
      setTimeout(() => (suppressClick.current = false), 60);
      const target = commit ? cardAt(state.x, state.id) : null;
      state.el.style.transform = '';
      state.el.style.transition = '';
      if (target !== null) {
        // Start the slide from where the card was let go, not from its old slot.
        const old = positions.current.get(state.id);
        if (old) positions.current.set(state.id, { x: old.x + state.dx, y: old.y + state.dy });
        onSwap(state.id, target);
      } else {
        state.el.animate(
          [{ transform: `translate(${state.dx}px, ${state.dy}px) scale(1.06)` }, { transform: 'translate(0, 0)' }],
          { duration: 260, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
        );
      }
    }
    setDragId(null);
    setOverId(null);
  };

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>, id: number) => {
    // Touch keeps scrolling the row; stars and other buttons inside the card are not handles.
    if (event.button !== 0 || event.pointerType === 'touch') return;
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
    state.dy = Math.max(-MAX_LIFT, Math.min(MAX_LIFT, event.clientY - state.startY));
    place(state);
  };

  return (
    <div className="shelf-body">
      <div ref={rowRef} className="shelf-row" onScroll={updateArrows}>
        {games.map((item) => (
          <div
            key={item.id}
            data-game-id={item.id}
            className={['card', dragId === item.id && 'dragging', overId === item.id && 'drop-target']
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
    </div>
  );
}
