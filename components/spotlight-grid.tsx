'use client';

import type { ReactNode } from 'react';
import { useEffect, useRef } from 'react';

export function SpotlightGrid({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    let rafId: number | null = null;
    let lastEvent: PointerEvent | null = null;

    function updateCards() {
      rafId = null;
      if (!grid || !lastEvent) return;
      const rect = grid.getBoundingClientRect();
      const x = lastEvent.clientX - rect.left;
      const y = lastEvent.clientY - rect.top;
      grid.style.setProperty('--spotlight-x', `${x.toFixed(1)}px`);
      grid.style.setProperty('--spotlight-y', `${y.toFixed(1)}px`);
      grid.style.setProperty('--spotlight-on', '1');

      const cards = grid.querySelectorAll<HTMLElement>('.nx-spotlight-card');
      cards.forEach((card) => {
        const cr = card.getBoundingClientRect();
        card.style.setProperty('--spotlight-card-x', `${(cr.left - rect.left).toFixed(1)}px`);
        card.style.setProperty('--spotlight-card-y', `${(cr.top - rect.top).toFixed(1)}px`);
      });
    }

    function onPointerMove(e: PointerEvent) {
      lastEvent = e;
      if (rafId === null) rafId = window.requestAnimationFrame(updateCards);
    }

    function onPointerLeave() {
      if (!grid) return;
      grid.style.setProperty('--spotlight-on', '0');
    }

    grid.addEventListener('pointermove', onPointerMove, { passive: true });
    grid.addEventListener('pointerleave', onPointerLeave);
    grid.addEventListener('pointercancel', onPointerLeave);

    return () => {
      grid.removeEventListener('pointermove', onPointerMove);
      grid.removeEventListener('pointerleave', onPointerLeave);
      grid.removeEventListener('pointercancel', onPointerLeave);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div ref={gridRef} className={`nx-spotlight-grid ${className}`.trim()}>
      {children}
    </div>
  );
}
