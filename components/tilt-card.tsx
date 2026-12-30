'use client';

import type { CSSProperties, ReactNode } from 'react';
import { useRef } from 'react';

export function TiltCard({
  children,
  className = '',
  maxTilt = 6,
  style,
}: {
  children: ReactNode;
  className?: string;
  maxTilt?: number;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLDivElement>(null);

  function handleMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== 'mouse') return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rx = (0.5 - py) * maxTilt * 2;
    const ry = (px - 0.5) * maxTilt * 2;
    el.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateZ(0)`;
    el.style.setProperty('--tilt-x', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--tilt-y', `${(py * 100).toFixed(1)}%`);
    el.style.setProperty('--tilt-on', '1');
  }

  function handleLeave() {
    const el = ref.current;
    if (!el) return;
    el.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg) translateZ(0)';
    el.style.setProperty('--tilt-on', '0');
  }

  return (
    <div
      ref={ref}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      onPointerCancel={handleLeave}
      className={`nx-tilt-card ${className}`.trim()}
      style={style}
    >
      {children}
    </div>
  );
}
